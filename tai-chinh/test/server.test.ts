import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { signToken, verifyInitData, verifyToken } from '../lib/auth.ts';
import { handleUpdate } from '../lib/bot.ts';
import { readEntry, readTargets } from '../lib/http.ts';
import { cumulative, dailyAllowance, lines, sum, total, unallocated, within } from '../lib/stats.ts';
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
					'A1:E': rows, 'D5:E9': rows.slice(0, 2), 'D13:E21': rows.slice(2), 'A2:O600': rows.slice(1),
					'J5:K9': [['Thẻ tín dụng', true], ['Nợ khác', true], ['', false]], 'J13:K21': [['Quỹ khẩn cấp', true], ['Mua nhà', true], ['Tiết kiệm khác', true]],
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

test('nút đổi danh mục, đổi nhóm, xoá', async () => {
	await say('cắt tóc 70k');
	assert.equal(lastRow()[4], 'Chi phí khác');
	const [change, flip, del] = [button(0), button(1), button(2)];
	for (const d of [change, flip, del]) assert.ok(Buffer.byteLength(d) <= 64);
	await press(change);
	const kb = sent.findLast((s) => s.method === 'editMessageText')!.body.reply_markup.inline_keyboard;
	await press(kb[1][0].callback_data);
	assert.equal(lastRow()[4], 'Giải trí');
	await press(flip);
	assert.deepEqual(sent.findLast((s) => s.method === 'editMessageText')!.body.reply_markup.inline_keyboard[0].map((b: any) => b.text), ['Thu nhập', 'Trả nợ', 'Tiết kiệm']);
	await press(`${flip}:0`);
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

const twelve = (v: number) => new Array<number>(12).fill(v);

test('mục tiêu nhập tay nằm ở tab riêng và có cảnh báo', async () => {
	const old = JSON.stringify([tabs.Sheet1, tabs['Cài đặt']]);
	await getStore().saveTargets({ '2026|chi|Ăn uống': twelve(100000), '2026|chi|Thuê nhà': twelve(5) });
	const t = { '2026|chi|Ăn uống': twelve(100000), '2026|tk|Mua nhà': [...twelve(0).slice(1), 7] };
	await getStore().saveTargets(t);
	assert.deepEqual((await getStore().load()).targets, t);
	assert.deepEqual(tabs.App_MucTieu.rows[0].slice(0, 4), ['Năm', 'Nhóm', 'Danh mục', 'Tháng 01']);
	assert.equal(JSON.stringify([tabs.Sheet1, tabs['Cài đặt']]), old, 'không đụng vào tab cũ');
	await say('ăn tối 85k');
	assert.match(sent.at(-1)!.body.text, /đã dùng 85%/);
	await say('ăn khuya 20k');
	assert.match(sent.at(-1)!.body.text, /vượt ngân sách tháng 5\.000đ/);
});

test('trả nợ và tiết kiệm nằm ở tab riêng, không tính là chi', async () => {
	const n = tabs.Sheet1.rows.length;
	await say('trả nợ thẻ tín dụng 900k\ntiết kiệm mua nhà 1tr\nlương 10tr\ntiền nhà 2tr');
	assert.equal(tabs.Sheet1.rows.length, n + 2);
	assert.deepEqual(tabs.App_NoTietKiem.rows.map((r) => r.slice(2)), [['TRẢ NỢ', 'TIẾT KIỆM', 'DANH MỤC'], [900000, '', 'Thẻ tín dụng'], ['', 1000000, 'Mua nhà']]);
	const data = await getStore().load();
	const dec = within(data.txs, '2026-12');
	assert.equal(sum(dec, 'chi'), 2000000);
	assert.equal(unallocated(dec), 6100000);
});

test('đổi nhóm thì chuyển đúng tab, không mất và không nhân đôi', async () => {
	await say('mua vàng 3tr');
	const n = tabs.Sheet1.rows.length;
	const id = button(0).slice(2);
	await press(`k:${id}:3`);
	assert.equal(tabs.Sheet1.rows.length, n - 1);
	assert.equal(lastRow()[1], 'thiếu ngày');
	assert.deepEqual(tabs.App_NoTietKiem.rows[1].slice(1), ['mua vàng', '', 3000000, 'Tiết kiệm khác']);
	const moved = sent.findLast((s) => s.method === 'editMessageText')!.body.reply_markup.inline_keyboard[0];
	for (const b of moved) assert.ok(Buffer.byteLength(b.callback_data) <= 64);
	await press(`${moved[1].callback_data}:1`);
	assert.equal(tabs.Sheet1.rows.length, n);
	assert.equal(tabs.App_NoTietKiem.rows.length, 1);
});

test('thống kê: chênh lệch, cộng dồn, số còn chi mỗi ngày', () => {
	const at = (d: string) => `2026-12-${d}T08:00:00`;
	const tx = (kind: any, category: string, amount: number, d = '02') => ({ id: d + category, at: at(d), note: '', amount, kind, category });
	const data = {
		txs: [tx('thu', 'Lương', 9_400_000), tx('chi', 'Ăn uống', 1_500_000), tx('chi', 'Đã xoá', 500_000, '05')],
		categories: { thu: [{ name: 'Lương', main: true }], chi: [{ name: 'Ăn uống', main: true }], no: [], tk: [] },
		targets: { '2026|thu|Lương': twelve(10_000_000), '2026|chi|Ăn uống': twelve(3_000_000) },
		skipped: 0,
	};
	assert.deepEqual(total(data, 'thu', '2026-12'), { target: 10_000_000, actual: 9_400_000, diff: -600_000, percent: 94 });
	assert.deepEqual(lines(data, 'chi', '2026-12').map((l) => [l.name, l.diff]), [['Ăn uống', 1_500_000], ['Đã xoá', -500_000]]);
	assert.equal(total(data, 'thu', '2026').target, 120_000_000);
	const run = cumulative(data.txs, '2026-12', at('06'));
	assert.deepEqual(run.slice(0, 7), [0, 1_500_000, 1_500_000, 1_500_000, 2_000_000, 2_000_000, null]);
	assert.equal(dailyAllowance(data, at('22')), 100_000);
	assert.equal(total(data, 'tk', '2026-12').percent, null);
});

test('API từ chối mục tiêu và giao dịch sai', () => {
	assert.throws(() => readTargets({ '2026|chi|A': [1, 2] }));
	assert.throws(() => readTargets({ '2026|xx|A': twelve(1) }));
	assert.throws(() => readTargets({ '2026|chi|A': twelve(-1) }));
	const cats = { thu: [], chi: [{ name: 'A', main: true }], no: [], tk: [] };
	const e = { at: '2026-12-01T08:00:00', note: '', amount: 5, kind: 'chi', category: 'A' };
	assert.deepEqual(readEntry(e, cats), e);
	for (const bad of [{ kind: 'tk' }, { kind: 'toString' }, { amount: 0 }, { amount: 1.5 }, { at: '2026-02-30T08:00:00' }]) assert.throws(() => readEntry({ ...e, ...bad }, cats));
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
