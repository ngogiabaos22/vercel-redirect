import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { signToken, verifyInitData, verifyToken } from '../lib/auth.ts';
import { handleUpdate } from '../lib/bot.ts';
import { fromSerial, toSerial } from '../lib/time.ts';

// Giả lập Google Sheets và Telegram ngay ở tầng HTTP: phần còn lại chạy code thật.
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
process.env.TELEGRAM_BOT_TOKEN = '1:test';
process.env.TELEGRAM_ALLOWED_IDS = '42';
process.env.SHEET_ID = 'https://docs.google.com/spreadsheets/d/abc_DEF-1/edit?usp=sharing';
process.env.GOOGLE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'a@b.c', private_key: privateKey });
process.env.APP_URL = 'https://so.example';

type Cell = string | number | boolean;
let tabs: Record<string, { id: number; rows: Cell[][] }>;
let sent: { method: string; body: any }[];
let writes: any[];

const value = (c: any): Cell => c?.userEnteredValue?.numberValue ?? c?.userEnteredValue?.stringValue ?? '';

function applyRequest(r: any) {
	writes.push(r);
	const by = (id: number) => Object.values(tabs).find((t) => t.id === id)!.rows;
	if (r.appendCells) by(r.appendCells.sheetId).push(...r.appendCells.rows.map((x: any) => x.values.map(value)));
	if (r.updateCells) {
		const { sheetId, startRowIndex, endRowIndex } = r.updateCells.range;
		for (let i = startRowIndex; i < endRowIndex; i++) by(sheetId)[i] = r.updateCells.rows[i - startRowIndex]?.values.map(value) ?? [];
	}
	if (r.deleteDimension) by(r.deleteDimension.range.sheetId).splice(r.deleteDimension.range.startIndex, 1);
	if (r.addSheet) tabs[r.addSheet.properties.title] = { id: r.addSheet.properties.sheetId, rows: [] };
}

globalThis.fetch = (async (input: any, init: any) => {
	const url = new URL(String(input));
	const json = (o: any, status = 200) => new Response(JSON.stringify(o), { status });
	if (url.host === 'oauth2.googleapis.com') return json({ access_token: 't', expires_in: 3600 });
	if (url.host === 'api.telegram.org') {
		sent.push({ method: url.pathname.split('/').pop()!, body: JSON.parse(init.body) });
		return json({ ok: true, result: {} });
	}
	assert.ok(url.pathname.startsWith('/v4/spreadsheets/abc_DEF-1'), url.pathname);
	if (url.pathname.endsWith(':batchUpdate')) {
		JSON.parse(init.body).requests.forEach(applyRequest);
		return json({});
	}
	if (url.pathname.endsWith('values:batchGet')) {
		return json({
			valueRanges: url.searchParams.getAll('ranges').map((r) => {
				const [, tab, cells] = r.match(/^'(.+)'!(.+)$/)!;
				if (!tabs[tab]) return {};
				const rows = tabs[tab].rows;
				const pick: Record<string, Cell[][]> = {
					'A1:E': rows, 'D5:E9': rows.slice(0, 2), 'D13:E21': rows.slice(2), 'A2:B60': rows.slice(1),
				};
				return { values: pick[cells] };
			}),
		});
	}
	return json({ sheets: Object.entries(tabs).map(([title, t]) => ({ properties: { title, sheetId: t.id } })) });
}) as typeof fetch;

const { getStore } = await import('../lib/config.ts');

beforeEach(() => {
	sent = [];
	writes = [];
	tabs = {
		Sheet1: {
			id: 11,
			rows: [
				[], ['', 'THÁNG 1'], ['THU', 1000],
				['THỜI GIAN', 'DANH MỤC', 'THU NHẬP', 'CHI TIÊU'],
				[45344, '', 5000000, '', 'MMO'],
				[45609.61612918982, 'ăn trưa', '', 30000, 'Ăn uống'],
				[45612.44781, 'nước', '', 68000, 'Thuê nhà'],
				['22/11/2024 21:29:28', 'gõ tay', '', '35000', 'Ăn uống'],
				['', 'thiếu ngày', '', 5000, 'Ăn uống'],
			],
		},
		'Cài đặt': { id: 12, rows: [['Lương', true], ['Thu nhập khác', true], ['Thuê nhà', true], ['Ăn uống', true], ['Giải trí', false], ['Chi phí khác', true]] },
	};
	(globalThis as any).__store = undefined;
});

const date = Date.parse('2026-12-24T07:00:00Z') / 1000;
const say = (text: string, id = 42, extra = {}) => handleUpdate({ message: { from: { id }, chat: { id, type: 'private' }, date, text, ...extra } });
const press = (data: string, id = 42) => handleUpdate({ callback_query: { id: 'q', from: { id }, data, message: { message_id: 5, chat: { id, type: 'private' } } } });
const lastRow = () => tabs.Sheet1.rows.at(-1)!;
const button = (n = 0) => sent.at(-1)!.body.reply_markup.inline_keyboard[0][n].callback_data as string;

test('ngày trong sheet đổi qua lại không lệch', () => {
	assert.equal(fromSerial(45609.61612918982), '2024-11-13T14:47:14');
	assert.equal(fromSerial(toSerial('2026-12-24T14:00:01')), '2026-12-24T14:00:01');
});

test('đọc nhật ký cũ, báo số dòng hỏng', async () => {
	const d = await getStore().load();
	assert.equal(d.txs.length, 4);
	assert.equal(d.skipped, 1);
	assert.deepEqual({ ...d.txs[3], id: '' }, { id: '', at: '2024-11-22T21:29:28', note: 'gõ tay', amount: 35000, kind: 'chi', category: 'Ăn uống' });
	assert.deepEqual(d.categories.chi.map((c) => c.name), ['Thuê nhà', 'Ăn uống', 'Giải trí', 'Chi phí khác']);
	assert.equal(writes.length, 0);
});

test('nhắn tin thì ghi đúng dòng, gửi lại không ghi trùng', async () => {
	await say('nước 70k');
	assert.deepEqual(lastRow(), [toSerial('2026-12-24T14:00:00'), 'nước', '', 70000, 'Thuê nhà']);
	const n = tabs.Sheet1.rows.length;
	await say('nước 70k');
	assert.equal(tabs.Sheet1.rows.length, n);
	assert.match(sent.at(-1)!.body.text, /−70\.000đ/);
});

test('ghi chú dạng công thức chỉ là chữ', async () => {
	await say('=IMPORTXML("http://x") 50k');
	assert.equal(writes[0].appendCells.rows[0].values[1].userEnteredValue.stringValue, '=IMPORTXML("http://x")');
});

test('nút đổi danh mục, thu/chi, xoá', async () => {
	await say('cắt tóc 70k');
	assert.equal(lastRow()[4], 'Chi phí khác');
	const [change, flip, del] = [button(0), button(1), button(2)];
	for (const d of [change, flip, del]) assert.ok(Buffer.byteLength(d) <= 64);
	await press(change);
	const kb = sent.findLast((s) => s.method === 'editMessageText')!.body.reply_markup.inline_keyboard;
	await press(kb[1][0].callback_data);
	assert.equal(lastRow()[4], 'Giải trí');
	await press(flip);
	assert.deepEqual(lastRow().slice(2), [70000, '', 'Thu nhập khác']);
	const n = tabs.Sheet1.rows.length;
	await press(del);
	assert.equal(tabs.Sheet1.rows.length, n, 'phải hỏi lại trước khi xoá');
	await press(del.replace('x:', 'd:'));
	assert.equal(tabs.Sheet1.rows.length, n - 1);
	assert.equal(lastRow()[1], 'thiếu ngày');
	await press(del.replace('x:', 'd:'));
	assert.equal(tabs.Sheet1.rows.length, n - 1);
	assert.equal(sent.at(-1)!.body.show_alert, true);
});

test('xoá đúng dòng dù sheet bị chèn thêm dòng', async () => {
	const t = (await getStore().load()).txs[1];
	tabs.Sheet1.rows.splice(4, 0, [45000, 'chèn tay', '', 1000, 'Ăn uống']);
	await getStore().remove(t.id);
	assert.ok(!tabs.Sheet1.rows.some((r) => r[1] === 'ăn trưa'));
	assert.ok(tabs.Sheet1.rows.some((r) => r[1] === 'nước'));
});

test('ngân sách nằm ở tab riêng và có cảnh báo', async () => {
	await getStore().saveBudgets({ 'Ăn uống': 100000, 'Thuê nhà': 5 });
	await getStore().saveBudgets({ 'Ăn uống': 100000 });
	assert.deepEqual((await getStore().load()).budgets, { 'Ăn uống': 100000 });
	await say('ăn tối 85k');
	assert.match(sent.at(-1)!.body.text, /đã dùng 85%/);
	await say('ăn khuya 20k');
	assert.match(sent.at(-1)!.body.text, /vượt ngân sách tháng 5\.000đ/);
});

test('người lạ và nhóm chat không chạm được vào sheet', async () => {
	const before = JSON.stringify(tabs);
	await say('ăn trưa 30k', 99);
	assert.match(sent.at(-1)!.body.text, /<code>99<\/code>/);
	await press('d:' + (await getStore().load()).txs[0].id, 99);
	await handleUpdate({ message: { from: { id: 42 }, chat: { id: -1, type: 'group' }, date, text: 'ăn trưa 30k' } });
	assert.equal(JSON.stringify(tabs), before);
});

test('lệnh báo cáo', async () => {
	await say('/thang 11/2024');
	assert.match(sent.at(-1)!.body.text, /Tháng 11\/2024[\s\S]*Chi 133\.000đ/);
	await say('/thang 13');
	assert.match(sent.at(-1)!.body.text, /Gõ tháng/);
	await say('/web');
	const link = sent.at(-1)!.body.reply_markup.inline_keyboard[1][0].url.split('#k=')[1];
	assert.equal(verifyToken('1:test', 'login', link), 42);
	assert.equal(verifyToken('1:test', 'session', link), null, 'link đăng nhập không dùng làm phiên được');
});

test('token và initData', () => {
	const t = signToken('b', 'session', 42, 60);
	assert.equal(verifyToken('b', 'session', t), 42);
	assert.equal(verifyToken('khac', 'session', t), null);
	assert.equal(verifyToken('b', 'session', t.replace(/^42/, '43')), null);
	assert.equal(verifyToken('b', 'session', t, Date.now() + 61_000), null);

	const make = (age: number) => {
		const f: Record<string, string> = { auth_date: String(Math.floor(Date.now() / 1000) - age), query_id: 'q', user: '{"id":42}' };
		const check = Object.keys(f).sort().map((k) => `${k}=${f[k]}`).join('\n');
		const hash = createHmac('sha256', createHmac('sha256', 'WebAppData').update('b').digest()).update(check).digest('hex');
		return new URLSearchParams({ ...f, hash }).toString();
	};
	assert.equal(verifyInitData('b', make(5)), 42);
	assert.equal(verifyInitData('b', make(5).replace('42', '43')), null);
	assert.equal(verifyInitData('b', make(90_000)), null);
});
