import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLine, parseText } from '../lib/parse.ts';
import { MemoryStore } from '../lib/demo.ts';
import type { Tx } from '../lib/types.ts';

const { categories } = await new MemoryStore([]).load();
const now = '2026-12-24T14:00:00';
const old = (note: string, category: string, kind: 'thu' | 'chi' = 'chi'): Tx => ({ id: note, at: '2024-11-16T10:45:10', note, amount: 1, kind, category });
const p = (s: string, history: Tx[] = []) => parseLine(s, { now, categories, history });

test('số tiền', () => {
	const cases: [string, number, string][] = [
		['ăn trưa 30k', 30_000, 'ăn trưa'],
		['30k ăn trưa', 30_000, 'ăn trưa'],
		['ăn trưa 30K', 30_000, 'ăn trưa'],
		['đóng trọ 1tr2', 1_200_000, 'đóng trọ'],
		['mua web 2tr150', 2_150_000, 'mua web'],
		['mua web 2tr150k', 2_150_000, 'mua web'],
		['lương 9,4 triệu', 9_400_000, 'lương'],
		['lương 9.4tr', 9_400_000, 'lương'],
		['lương 9 triệu 4', 9_400_000, 'lương'],
		['đóng trọ 1.200.000', 1_200_000, 'đóng trọ'],
		['đóng trọ 1200000đ', 1_200_000, 'đóng trọ'],
		['mua web 1.200k', 1_200_000, 'mua web'],
		['tiền điện 250 nghìn', 250_000, 'tiền điện'],
		['bán đất 1,5 tỷ', 1_500_000_000, 'bán đất'],
		['mua 2 domain web 2400k', 2_400_000, 'mua 2 domain web'],
		['Mua quà Tết 123456', 123_456, 'Mua quà Tết'],
		['cafe - 25k', 25_000, 'cafe'],
		['lương tháng 11 9tr4', 9_400_000, 'lương tháng 11'],
	];
	for (const [text, amount, note] of cases) {
		const r = p(text);
		assert.equal(r?.amount, amount, text);
		assert.equal(r?.note, note, text);
		assert.equal(r?.guessed, false, text);
	}
});

test('số trần là nghìn đồng và có đánh dấu', () => {
	assert.deepEqual([p('đổ xăng 70')?.amount, p('đổ xăng 70')?.guessed], [70_000, true]);
	assert.equal(p('lương tháng 11'), null);
	assert.equal(p('hello'), null);
	assert.equal(p('ăn 0k'), null);
});

test('thu hay chi', () => {
	const kinds: [string, string][] = [
		['ăn trưa 30k', 'chi'], ['+500k bán đồ cũ', 'thu'], ['lương 9tr4', 'thu'], ['lương - 9tr4', 'thu'],
		['hoàn ăn nhậu 60k', 'thu'], ['thu 200k tiền cọc', 'thu'], ['thuê trọ 1tr2', 'chi'], ['-9tr trả lương thợ', 'chi'],
		['bạn mượn 50k', 'chi'], ['chi phí hằng ngày 35k', 'chi'],
	];
	for (const [text, kind] of kinds) assert.equal(p(text)?.kind, kind, text);
	assert.equal(p('thu 200k tiền cọc')?.note, 'tiền cọc');
	assert.equal(p('chi phí hằng ngày 35k')?.note, 'chi phí hằng ngày');
});

test('danh mục', () => {
	const cats: [string, string][] = [
		['ăn trưa 30k', 'Ăn uống'], ['an trua 30k', 'Ăn uống'], ['đổ xăng 70k', 'Xăng xe'], ['tiền điện 330k', 'Thuê nhà'],
		['mua trà sữa 99k', 'Ăn uống'], ['chơi bi a 310k', 'Giải trí'], ['cắt tóc 70k', 'Chi phí khác'],
		['lương 9tr', 'Lương'], ['hoàn ăn nhậu 60k', 'Thu nhập khác'], ['làm freelance +3tr', 'Lương freelancer'],
		['chi phí hằng ngày 35k', 'Chi phí hằng ngày'],
	];
	for (const [text, c] of cats) assert.equal(p(text)?.category, c, text);
});

test('nhớ cách phân loại cũ', () => {
	assert.equal(p('nước 68k')?.category, 'Chi phí khác');
	assert.equal(p('Nước 68k', [old('nước', 'Thuê nhà')])?.category, 'Thuê nhà');
	assert.equal(p('web khách 3tr', [old('web khách', 'MMO', 'thu')])?.kind, 'thu');
});

test('ngày', () => {
	assert.equal(p('hôm qua ăn tối 50k')?.at, '2026-12-23T14:00:00');
	assert.equal(p('hôm qua ăn tối 50k')?.note, 'ăn tối');
	assert.equal(p('15/12 tiền điện 330k')?.at, '2026-12-15T14:00:00');
	assert.equal(p('tiền điện 330k 15/12')?.at, '2026-12-15T14:00:00');
	assert.equal(p('30/12 thuê trọ 1tr2')?.at, '2025-12-30T14:00:00');
	assert.equal(p('ngày 5/1/2024 lương 7tr')?.at, '2024-01-05T14:00:00');
	assert.equal(p('31/2 ăn 50k')?.at, now);
});

test('nhiều dòng', () => {
	const r = parseText('ăn sáng 15k\n\nmua áo\ncafe 20k', { now, categories, history: [] });
	assert.deepEqual(r.entries.map((e) => e.at.slice(-2)), ['00', '01']);
	assert.deepEqual(r.failed, ['mua áo']);
});
