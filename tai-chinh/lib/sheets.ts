import { createSign } from 'node:crypto';
import type { Budgets, Categories, Data, Entry, Kind, Tx } from './types.ts';
import { type Store, UserError, baseId, notFound, withIds } from './store.ts';
import { fromSerial, toSerial } from './time.ts';

const LOG_TAB = 'Sheet1';
const SETTINGS_TAB = 'Cài đặt';
const BUDGET_TAB = 'App_NganSach';
const BUDGET_ROWS = 60;

export interface ServiceAccount {
	client_email: string;
	private_key: string;
}

type Cell = string | number | boolean | null | undefined;
interface Row extends Tx {
	/** Chỉ số dòng trong sheet, tính từ 0. */
	row: number;
}
interface Loaded extends Data {
	rows: Row[];
}

const num = (v: Cell) =>
	typeof v === 'number' ? Math.round(v) : typeof v === 'string' ? Number(v.replace(/[^\d-]/g, '')) || 0 : 0;

/** Ngày gõ tay dạng chữ "22/11/2024 21:29:28" thay vì ô ngày. */
function readDate(v: Cell): string | null {
	if (typeof v === 'number' && v > 0) return fromSerial(v);
	const m = typeof v === 'string' && v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
	if (!m) return null;
	const p = (x: string | undefined) => (x ?? '0').padStart(2, '0');
	const at = `${m[3]}-${p(m[2])}-${p(m[1])}T${p(m[4])}:${p(m[5])}:${p(m[6])}`;
	return Number.isNaN(Date.parse(`${at}Z`)) ? null : at;
}

export function readLog(values: Cell[][]): { rows: Row[]; skipped: number } {
	const header = values.findIndex((r) => String(r[0] ?? '').trim().toUpperCase() === 'THỜI GIAN');
	if (header < 0) throw new UserError(`Không thấy dòng tiêu đề "THỜI GIAN" ở cột A của tab ${LOG_TAB}.`, 500);
	let skipped = 0;
	const found: (Entry & { row: number })[] = [];
	values.slice(header + 1).forEach((r, i) => {
		if (!r.some((c) => c !== '' && c != null)) return;
		const at = readDate(r[0]);
		const thu = num(r[2]);
		const chi = num(r[3]);
		if (!at || thu < 0 || chi < 0 || !!thu === !!chi) {
			skipped++;
			return;
		}
		found.push({
			at,
			note: String(r[1] ?? '').trim(),
			amount: thu || chi,
			kind: thu ? 'thu' : 'chi',
			category: String(r[4] ?? '').trim() || 'Chưa phân loại',
			row: header + 1 + i,
		});
	});
	return { rows: withIds(found), skipped };
}

export class SheetsStore implements Store {
	private sheetId: string;
	private account: ServiceAccount;
	private token: { value: string; expires: number } | null = null;
	private tabs: Map<string, number> | null = null;

	constructor(sheetId: string, account: ServiceAccount) {
		this.sheetId = sheetId;
		this.account = account;
	}

	private async accessToken(): Promise<string> {
		if (this.token && this.token.expires > Date.now() + 60_000) return this.token.value;
		const iat = Math.floor(Date.now() / 1000);
		const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
		const body = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({
			iss: this.account.client_email,
			scope: 'https://www.googleapis.com/auth/spreadsheets',
			aud: 'https://oauth2.googleapis.com/token',
			iat,
			exp: iat + 3600,
		})}`;
		const signature = createSign('RSA-SHA256').update(body).sign(this.account.private_key, 'base64url');
		const res = await fetch('https://oauth2.googleapis.com/token', {
			method: 'POST',
			body: new URLSearchParams({
				grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
				assertion: `${body}.${signature}`,
			}),
		});
		if (!res.ok) throw new UserError('Google từ chối khoá service account. Hãy dán lại GOOGLE_SERVICE_ACCOUNT.', 502);
		const json = await res.json();
		this.token = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
		return this.token.value;
	}

	private async api(path: string, body?: object): Promise<any> {
		const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${this.sheetId}${path}`, {
			method: body ? 'POST' : 'GET',
			headers: { Authorization: `Bearer ${await this.accessToken()}`, 'Content-Type': 'application/json' },
			body: body && JSON.stringify(body),
		});
		if (res.ok) return res.json();
		console.error('Sheets API', res.status, (await res.text()).slice(0, 500));
		if (res.status === 403)
			throw new UserError('Chưa có quyền sửa sheet: hãy chia sẻ sheet cho email service account (quyền Người chỉnh sửa) và bật Google Sheets API.', 502);
		if (res.status === 404) throw new UserError('Không tìm thấy sheet: kiểm tra lại SHEET_ID.', 502);
		if (res.status === 429) throw new UserError('Google Sheets đang giới hạn tốc độ, thử lại sau một phút.', 503);
		throw new UserError('Google Sheets đang lỗi, thử lại sau ít phút.', 502);
	}

	private async loadTabs() {
		const meta = await this.api('?fields=sheets.properties(sheetId,title)');
		this.tabs = new Map(meta.sheets.map((s: any) => [s.properties.title, s.properties.sheetId]));
		return this.tabs;
	}

	private async tab(name: string): Promise<number> {
		const id = (this.tabs ?? (await this.loadTabs())).get(name);
		if (id === undefined) throw new UserError(`Sheet không có tab "${name}".`, 500);
		return id;
	}

	private async read(): Promise<Loaded> {
		let tabs = this.tabs;
		if (!tabs?.has(BUDGET_TAB)) tabs = await this.loadTabs();
		await this.tab(LOG_TAB);
		await this.tab(SETTINGS_TAB);
		const ranges = [`'${LOG_TAB}'!A1:E`, `'${SETTINGS_TAB}'!D5:E9`, `'${SETTINGS_TAB}'!D13:E21`];
		if (tabs.has(BUDGET_TAB)) ranges.push(`'${BUDGET_TAB}'!A2:B${BUDGET_ROWS}`);
		const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
		let res;
		try {
			res = await this.api(
				`/values:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`,
			);
		} catch (e) {
			this.tabs = null; // tab vừa bị đổi tên hoặc xoá: lần sau đọc lại danh sách
			throw e;
		}
		const [log, thu, chi, budget]: Cell[][][] = res.valueRanges.map((v: any) => v.values ?? []);
		const list = (v: Cell[][]) =>
			v.filter((r) => String(r[0] ?? '').trim()).map((r) => ({ name: String(r[0]).trim(), main: r[1] === true }));
		const categories: Categories = { thu: list(thu), chi: list(chi) };
		const budgets: Budgets = {};
		for (const r of budget ?? []) if (r[0] && num(r[1]) > 0) budgets[String(r[0]).trim()] = num(r[1]);
		const { rows, skipped } = readLog(log);
		return { rows, txs: rows.map(({ row: _, ...t }) => t), categories, budgets, skipped };
	}

	async load(): Promise<Data> {
		const { rows: _, ...data } = await this.read();
		return data;
	}

	private cells(e: Entry) {
		// Kiểu dữ liệu ghi rõ ràng nên ghi chú bắt đầu bằng "=" vẫn chỉ là chữ, không thành công thức.
		const money = (kind: Kind) => ({
			...(e.kind === kind && { userEnteredValue: { numberValue: e.amount } }),
			userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '#,##0 "đ"' } },
		});
		return [
			{
				userEnteredValue: { numberValue: toSerial(e.at) },
				userEnteredFormat: { numberFormat: { type: 'DATE_TIME', pattern: 'dd/mm/yyyy h:mm:ss' } },
			},
			{ userEnteredValue: { stringValue: e.note } },
			money('thu'),
			money('chi'),
			{ userEnteredValue: { stringValue: e.category } },
		];
	}

	private static FIELDS = 'userEnteredValue,userEnteredFormat.numberFormat';

	async add(entries: Entry[]): Promise<Tx[]> {
		const { rows } = await this.read();
		const existing = new Map(rows.map((r) => [r.id, r]));
		const fresh = entries.filter((e) => !existing.has(baseId(e)));
		if (fresh.length) {
			await this.api(':batchUpdate', {
				requests: [
					{
						appendCells: {
							sheetId: await this.tab(LOG_TAB),
							rows: fresh.map((e) => ({ values: this.cells(e) })),
							fields: SheetsStore.FIELDS,
						},
					},
				],
			});
		}
		return entries.map((e) => existing.get(baseId(e)) ?? { ...e, id: baseId(e) });
	}

	private async find(id: string): Promise<Row> {
		const row = (await this.read()).rows.find((r) => r.id === id);
		if (!row) throw notFound();
		return row;
	}

	async update(id: string, entry: Entry): Promise<Tx> {
		const { row } = await this.find(id);
		await this.api(':batchUpdate', {
			requests: [
				{
					updateCells: {
						range: {
							sheetId: await this.tab(LOG_TAB),
							startRowIndex: row,
							endRowIndex: row + 1,
							startColumnIndex: 0,
							endColumnIndex: 5,
						},
						rows: [{ values: this.cells(entry) }],
						fields: SheetsStore.FIELDS,
					},
				},
			],
		});
		return { ...entry, id: baseId(entry) };
	}

	async remove(id: string): Promise<Tx> {
		const { row, ...tx } = await this.find(id);
		await this.api(':batchUpdate', {
			requests: [
				{
					deleteDimension: {
						range: { sheetId: await this.tab(LOG_TAB), dimension: 'ROWS', startIndex: row, endIndex: row + 1 },
					},
				},
			],
		});
		return tx;
	}

	async saveBudgets(budgets: Budgets): Promise<void> {
		const tabs = await this.loadTabs();
		const requests: object[] = [];
		let sheetId = tabs.get(BUDGET_TAB);
		if (sheetId === undefined) {
			sheetId = 1 + Math.floor(Math.random() * 2_000_000_000);
			requests.push({
				addSheet: { properties: { sheetId, title: BUDGET_TAB, gridProperties: { rowCount: 100, columnCount: 5 } } },
			});
		}
		const text = (stringValue: string) => ({ userEnteredValue: { stringValue } });
		requests.push({
			updateCells: {
				range: { sheetId, startRowIndex: 0, endRowIndex: BUDGET_ROWS, startColumnIndex: 0, endColumnIndex: 2 },
				rows: [
					{ values: [text('Danh mục'), text('Ngân sách mỗi tháng')] },
					...Object.entries(budgets).map(([name, amount]) => ({
						values: [
							text(name),
							{
								userEnteredValue: { numberValue: amount },
								userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern: '#,##0 "đ"' } },
							},
						],
					})),
				],
				fields: SheetsStore.FIELDS,
			},
		});
		await this.api(':batchUpdate', { requests });
		this.tabs = null;
	}
}
