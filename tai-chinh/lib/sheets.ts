import { createSign } from 'node:crypto';
import { type Data, type Entry, KINDS, KIND_NAME, type Kind, type Targets, type Tx, targetKey } from './types.ts';
import { LOG_KINDS, type Log, type Store, UserError, baseId, logOf, notFound, withIds } from './store.ts';
import { fromSerial, toSerial } from './time.ts';

const SETTINGS_TAB = 'Cài đặt';
// Hai tab App_ do app tự tạo khi cần.
const LOG_TABS: Record<Log, string> = { so: 'Sheet1', quy: 'App_NoTietKiem' };
const TARGET_TAB = 'App_MucTieu';
const TARGET_ROWS = 600;
const LOG_HEADER = ['THỜI GIAN', 'NỘI DUNG', 'TRẢ NỢ', 'TIẾT KIỆM', 'DANH MỤC'];
const TARGET_HEADER = ['Năm', 'Nhóm', 'Danh mục', ...Array.from({ length: 12 }, (_, i) => `Tháng ${String(i + 1).padStart(2, '0')}`)];

export interface ServiceAccount {
	client_email: string;
	private_key: string;
}

type Cell = string | number | boolean | null | undefined;
interface Row extends Tx {
	/** Chỉ số dòng trong sheet, tính từ 0. */
	row: number;
}
interface Loaded {
	data: Data;
	rows: Record<Log, Row[]>;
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

export function readLog(values: Cell[][], [left, right]: [Kind, Kind]): { rows: Row[]; skipped: number } {
	const header = values.findIndex((r) => String(r[0] ?? '').trim().toUpperCase() === 'THỜI GIAN');
	if (header < 0) throw new UserError(`Không thấy dòng tiêu đề "THỜI GIAN" ở cột A của tab nhật ký.`, 500);
	let skipped = 0;
	const found: (Entry & { row: number })[] = [];
	values.slice(header + 1).forEach((r, i) => {
		if (!r.some((c) => c !== '' && c != null)) return;
		const at = readDate(r[0]);
		const a = num(r[2]);
		const b = num(r[3]);
		if (!at || a < 0 || b < 0 || !!a === !!b) {
			skipped++;
			return;
		}
		found.push({
			at,
			note: String(r[1] ?? '').trim(),
			amount: a || b,
			kind: a ? left : right,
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
		if (!tabs || !tabs.has(LOG_TABS.quy) || !tabs.has(TARGET_TAB)) tabs = await this.loadTabs();
		await this.tab(LOG_TABS.so);
		await this.tab(SETTINGS_TAB);
		const ranges: Record<string, string> = {
			so: `'${LOG_TABS.so}'!A1:E`,
			thu: `'${SETTINGS_TAB}'!D5:E9`,
			chi: `'${SETTINGS_TAB}'!D13:E21`,
			no: `'${SETTINGS_TAB}'!J5:K9`,
			tk: `'${SETTINGS_TAB}'!J13:K21`,
			...(tabs.has(LOG_TABS.quy) && { quy: `'${LOG_TABS.quy}'!A1:E` }),
			...(tabs.has(TARGET_TAB) && { targets: `'${TARGET_TAB}'!A2:O${TARGET_ROWS}` }),
		};
		const query = Object.values(ranges).map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
		let res;
		try {
			res = await this.api(
				`/values:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`,
			);
		} catch (e) {
			this.tabs = null; // tab vừa bị đổi tên hoặc xoá: lần sau đọc lại danh sách
			throw e;
		}
		const got: Record<string, Cell[][]> = Object.fromEntries(
			Object.keys(ranges).map((key, i) => [key, res.valueRanges[i].values ?? []]),
		);
		const list = (v: Cell[][]) =>
			v.filter((r) => String(r[0] ?? '').trim()).map((r) => ({ name: String(r[0]).trim(), main: r[1] === true }));

		const targets: Targets = {};
		for (const [year, group, name, ...months] of got.targets ?? []) {
			const kind = KINDS.find((k) => KIND_NAME[k] === group);
			if (year && kind && name) targets[targetKey(String(year), kind, String(name).trim())] = Array.from({ length: 12 }, (_, i) => Math.max(0, num(months[i])));
		}

		const so = readLog(got.so, LOG_KINDS.so);
		const quy = got.quy?.length ? readLog(got.quy, LOG_KINDS.quy) : { rows: [], skipped: 0 };
		return {
			rows: { so: so.rows, quy: quy.rows },
			data: {
				txs: [...so.rows, ...quy.rows].map(({ row: _, ...t }) => t),
				categories: { thu: list(got.thu), chi: list(got.chi), no: list(got.no), tk: list(got.tk) },
				targets,
				skipped: so.skipped + quy.skipped,
			},
		};
	}

	async load(): Promise<Data> {
		return (await this.read()).data;
	}

	private cells(e: Entry) {
		// Kiểu dữ liệu ghi rõ ràng nên ghi chú bắt đầu bằng "=" vẫn chỉ là chữ, không thành công thức.
		const [left, right] = LOG_KINDS[logOf(e.kind)];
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
			money(left),
			money(right),
			{ userEnteredValue: { stringValue: e.category } },
		];
	}

	private static FIELDS = 'userEnteredValue,userEnteredFormat.numberFormat';

	/** ID của tab, kèm yêu cầu tạo tab nếu chưa có. */
	private async ensureTab(title: string, rowCount: number, header: string[]): Promise<{ sheetId: number; create: object[] }> {
		const found = (this.tabs?.has(title) ? this.tabs : await this.loadTabs()).get(title);
		if (found !== undefined) return { sheetId: found, create: [] };
		const sheetId = 1 + Math.floor(Math.random() * 2_000_000_000);
		this.tabs = null;
		return {
			sheetId,
			create: [
				{ addSheet: { properties: { sheetId, title, gridProperties: { rowCount, columnCount: header.length, frozenRowCount: 1 } } } },
				{
					updateCells: {
						range: { sheetId, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: header.length },
						rows: [{ values: header.map((stringValue) => ({ userEnteredValue: { stringValue } })) }],
						fields: SheetsStore.FIELDS,
					},
				},
			],
		};
	}

	private async append(log: Log, entries: Entry[]): Promise<object[]> {
		const { sheetId, create } =
			log === 'so' ? { sheetId: await this.tab(LOG_TABS.so), create: [] } : await this.ensureTab(LOG_TABS.quy, 200, LOG_HEADER);
		return [
			...create,
			{ appendCells: { sheetId, rows: entries.map((e) => ({ values: this.cells(e) })), fields: SheetsStore.FIELDS } },
		];
	}

	async add(entries: Entry[]): Promise<Tx[]> {
		const existing = new Map((await this.read()).data.txs.map((t) => [t.id, t]));
		const requests: object[] = [];
		for (const log of ['so', 'quy'] as const) {
			const fresh = entries.filter((e) => logOf(e.kind) === log && !existing.has(baseId(e)));
			if (fresh.length) requests.push(...(await this.append(log, fresh)));
		}
		if (requests.length) await this.api(':batchUpdate', { requests });
		return entries.map((e) => existing.get(baseId(e)) ?? { ...e, id: baseId(e) });
	}

	private async find(id: string) {
		const { rows } = await this.read();
		for (const log of ['so', 'quy'] as const) {
			const found = rows[log].find((r) => r.id === id);
			if (found) {
				const { row, ...tx } = found;
				return { row, tx, log, sheetId: await this.tab(LOG_TABS[log]) };
			}
		}
		throw notFound();
	}

	async update(id: string, entry: Entry): Promise<Tx> {
		const { row, log, sheetId } = await this.find(id);
		const drop = { deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: row, endIndex: row + 1 } } };
		const requests =
			logOf(entry.kind) === log
				? [
						{
							updateCells: {
								range: { sheetId, startRowIndex: row, endRowIndex: row + 1, startColumnIndex: 0, endColumnIndex: 5 },
								rows: [{ values: this.cells(entry) }],
								fields: SheetsStore.FIELDS,
							},
						},
					]
				: [drop, ...(await this.append(logOf(entry.kind), [entry]))]; // đổi nhóm: chuyển sang tab kia trong cùng một lệnh
		await this.api(':batchUpdate', { requests });
		return { ...entry, id: baseId(entry) };
	}

	async remove(id: string): Promise<Tx> {
		const { row, tx, sheetId } = await this.find(id);
		await this.api(':batchUpdate', {
			requests: [{ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: row, endIndex: row + 1 } } }],
		});
		return tx;
	}

	async saveTargets(targets: Targets): Promise<void> {
		const { sheetId, create } = await this.ensureTab(TARGET_TAB, TARGET_ROWS, TARGET_HEADER);
		const number = (numberValue: number, pattern: string) => ({
			userEnteredValue: { numberValue },
			userEnteredFormat: { numberFormat: { type: 'NUMBER', pattern } },
		});
		const rows = Object.entries(targets).map(([key, months]) => {
			const [year, kind, ...name] = key.split('|');
			return {
				values: [
					number(Number(year), '0'),
					{ userEnteredValue: { stringValue: KIND_NAME[kind as Kind] } },
					{ userEnteredValue: { stringValue: name.join('|') } },
					...months.map((v) => number(v, '#,##0 "đ"')),
				],
			};
		});
		await this.api(':batchUpdate', {
			requests: [
				...create,
				{
					updateCells: {
						range: { sheetId, startRowIndex: 1, endRowIndex: TARGET_ROWS, startColumnIndex: 0, endColumnIndex: TARGET_HEADER.length },
						rows,
						fields: SheetsStore.FIELDS,
					},
				},
			],
		});
	}
}
