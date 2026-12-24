import type { Categories, Entry, Kind, Tx } from './types.ts';
import { addDays, addSeconds, isDateTime } from './time.ts';

export interface Parsed extends Entry {
	/** Số không có đơn vị ("xăng 70") nên được hiểu là nghìn đồng. */
	guessed: boolean;
}

interface Context {
	now: string;
	categories: Categories;
	/** Giao dịch cũ, để nhớ cách phân loại trước đây. */
	history: Tx[];
}

const L = '(?<![\\p{L}\\p{N}.,/])';
const R = '(?![\\p{L}\\p{N}/])';
const NUM = '(\\d+(?:[.,]\\d+)*)';

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
const clean = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

const isGrouped = (s: string) => /^\d{1,3}([.,]\d{3})+$/.test(s);
const digits = (s: string) => Number(s.replace(/[.,]/g, ''));
const decimal = (s: string) => Number(s.replace(',', '.'));

interface Amount {
	value: number;
	start: number;
	end: number;
	guessed: boolean;
}

function findAmount(text: string): Amount | null {
	const s = text.toLowerCase();
	const hit = (m: RegExpMatchArray, value: number, guessed = false): Amount | null =>
		Number.isFinite(value) && Math.round(value) > 0
			? { value: Math.round(value), start: m.index!, end: m.index! + m[0].length, guessed }
			: null;
	const last = (re: string) => [...s.matchAll(new RegExp(re, 'gu'))].at(-1);

	// 1tr2, 2tr150, 9,4 triệu, 1tr200k, 3 củ
	let m: RegExpMatchArray | undefined = last(`${L}${NUM}\\s*(?:(?:tr|củ)(?:(\\d{1,3})(k)?)?|(?:triệu|trieu)(?:\\s*(\\d{1,3})(k)?)?)(?:\\s*(?:đ|vnđ|vnd))?${R}`);
	if (m) {
		const tail = m[2] ?? m[4];
		const k = m[3] ?? m[5];
		const extra = !tail ? 0 : k ? Number(tail) * 1000 : (Number(tail) / 10 ** tail.length) * 1e6;
		return hit(m, decimal(m[1]) * 1e6 + extra);
	}
	m = last(`${L}${NUM}\\s*(?:tỷ|tỉ)${R}`);
	if (m) return hit(m, decimal(m[1]) * 1e9);
	// 30k, 250 nghìn, 1.200k
	m = last(`${L}${NUM}\\s*(?:k|nghìn|nghin|ngàn|ngan)${R}`);
	if (m) return hit(m, (isGrouped(m[1]) ? digits(m[1]) : decimal(m[1])) * 1000);
	// 1.200.000, 35000đ
	m = last(`${L}(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,})(?:\\s*(?:đ|d|vnđ|vnd|đồng))?${R}`);
	if (m) return hit(m, digits(m[1]));
	// "xăng 70": số trần chỉ được tính khi nằm ở đầu hoặc cuối câu, và không phải "tháng 11"
	m =
		s.match(new RegExp(`(?<!(?:tháng|thang|ngày|ngay|lần|số|quý|năm|tuần)\\s*)(?<![\\p{L}\\p{N}.,/])(\\d{1,3})\\s*$`, 'u')) ??
		s.match(new RegExp(`^\\s*[+-]?\\s*(\\d{1,3})(?=\\s|$)`, 'u')) ??
		undefined;
	if (m) {
		const offset = m[0].indexOf(m[1]);
		return { value: Number(m[1]) * 1000, start: m.index! + offset, end: m.index! + offset + m[1].length, guessed: true };
	}
	return null;
}

function takeDate(text: string, now: string): { at: string; rest: string } {
	const time = now.slice(10);
	const rel: [RegExp, number][] = [
		[/(?<!\p{L})(hôm kia|hom kia)(?!\p{L})/iu, -2],
		[/(?<!\p{L})(hôm qua|hom qua|tối qua|toi qua)(?!\p{L})/iu, -1],
		[/(?<!\p{L})(hôm nay|hom nay)(?!\p{L})/iu, 0],
	];
	for (const [re, days] of rel) {
		if (re.test(text)) return { at: addDays(now, days), rest: text.replace(re, ' ') };
	}
	const D = '(?:ngày\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?';
	const m = text.match(new RegExp(`^\\s*${D}(?=\\s|$)`, 'iu')) ?? text.match(new RegExp(`(?<=\\s)${D}\\s*$`, 'iu'));
	if (m) {
		const pad = (x: string) => x.padStart(2, '0');
		const year = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : now.slice(0, 4);
		let at = `${year}-${pad(m[2])}-${pad(m[1])}${time}`;
		// "30/12" gõ vào tháng 1 là của năm trước
		if (!m[3] && at.slice(0, 10) > now.slice(0, 10)) at = `${Number(year) - 1}${at.slice(4)}`;
		if (isDateTime(at)) return { at, rest: text.replace(m[0], ' ') };
	}
	return { at: now, rest: text };
}

const DEBT = ['trả nợ', 'trả góp', 'trả ngân hàng', 'trả thẻ', 'thẻ tín dụng'];
const SAVING = ['tiết kiệm', 'để dành', 'góp quỹ', 'bỏ quỹ'];
const INCOME = ['lương', 'thưởng', 'hoàn', 'hoàn tiền', 'lãi', 'cổ tức', 'nhận', 'bán', 'mmo', 'freelance', 'freelancer'];

// Chỉ dùng khi tên danh mục có thật trong tab "Cài đặt".
const RULES: Record<string, string[]> = {
	'Lương': ['lương', 'thưởng'],
	'Lương freelancer': ['freelance', 'freelancer', 'lương freelancer'],
	'MMO': ['mmo', 'adsense', 'affiliate', 'hoa hồng'],
	'Thu đầu tư': ['lãi', 'cổ tức', 'đầu tư', 'cổ phiếu'],
	'Trả ngân hàng': ['ngân hàng', 'trả góp'],
	'Thẻ tín dụng': ['thẻ', 'trả thẻ'],
	'Quỹ khẩn cấp': ['khẩn cấp', 'dự phòng'],
	'Kỳ nghỉ': ['du lịch'],
	'Mua nhà': ['nhà'],
	'Thuê nhà': ['trọ', 'thuê nhà', 'tiền nhà', 'thuê trọ', 'đóng trọ', 'tiền điện', 'tiền nước', 'điện nước'],
	'Ăn uống': ['ăn', 'uống', 'cơm', 'phở', 'bún', 'cafe', 'cà phê', 'cf', 'coffee', 'trà', 'trà sữa', 'bia', 'nhậu', 'lẩu', 'bánh', 'đi chợ', 'siêu thị'],
	'Học tập': ['học', 'học phí', 'khoá học', 'khóa học', 'sách'],
	'Bảo hiểm': ['bảo hiểm', 'bhyt', 'bhxh'],
	'Internet/ điện thoại': ['internet', 'wifi', '4g', '5g', 'cước', 'nạp điện thoại', 'tiền mạng', 'sim'],
	'Giải trí': ['bi a', 'bida', 'phim', 'game', 'karaoke', 'du lịch', 'netflix', 'spotify'],
	'Xăng xe': ['xăng', 'đổ xăng', 'xăng xe', 'rửa xe', 'sửa xe', 'gửi xe', 'thay dầu', 'vé xe'],
};

function longestKeyword(note: string, words: string[]): number {
	// Gõ không dấu thì so khớp không dấu; có dấu thì so đúng dấu để "bạn" không thành "bán".
	const bare = plain(note) === note;
	let best = 0;
	for (const w of words) {
		const k = bare ? plain(w) : w;
		if (k.length > best && ` ${note.replace(/[^\p{L}\p{N}]+/gu, ' ')} `.includes(` ${k} `)) best = k.length;
	}
	return best;
}

function remembered(note: string, history: Tx[], kind?: Kind): Tx | undefined {
	if (!note) return undefined;
	let found: Tx | undefined;
	for (const t of history) {
		if (kind && t.kind !== kind) continue;
		if (clean(t.note) === note && (!found || t.at >= found.at)) found = t;
	}
	return found;
}

export function guessCategory(rawNote: string, kind: Kind, categories: Categories, history: Tx[]): string {
	const names = categories[kind].map((c) => c.name);
	const note = clean(rawNote);
	const old = remembered(note, history, kind);
	if (old && names.includes(old.category)) return old.category;
	let best = '';
	let length = 0;
	for (const name of names) {
		const n = longestKeyword(note, [name.toLowerCase(), ...(RULES[name] ?? [])]);
		if (n > length) [best, length] = [name, n];
	}
	return best || names.find((n) => n.toLowerCase().includes('khác')) || names.at(-1) || '';
}

/** Hiểu một dòng như "ăn trưa 30k", "+500k bán đồ", "hôm qua đổ xăng 70". */
export function parseLine(line: string, ctx: Context): Parsed | null {
	const { at, rest } = takeDate(line.normalize('NFC'), ctx.now);
	const amount = findAmount(rest);
	if (!amount || amount.value > 1e12) return null;

	let before = rest.slice(0, amount.start);
	// "-30k" là dấu trừ, còn "lương - 9tr" chỉ là gạch nối
	const sign = before.match(/(?:^|\s)(\+(?=\s*$)|-$)/)?.[1];
	if (sign) before = before.replace(/[+-]\s*$/, '');
	let note = `${before} ${rest.slice(amount.end)}`.replace(/\s+/g, ' ').trim();

	const word = note.match(/^(thu|chi)(?=\s|:|$)(?!\s+(?:phí|nhập|tiêu))\s*:?\s*/iu);
	if (word) note = note.slice(word[0].length);
	note = note.replace(/^[\s:,;–-]+|[\s:,;–-]+$/g, '').slice(0, 200);

	const key = clean(note);
	const kind: Kind =
		sign === '+' ? 'thu'
		: sign === '-' ? 'chi'
		: word ? (word[1].toLowerCase() as Kind)
		: (remembered(key, ctx.history)?.kind ??
			(longestKeyword(key, DEBT) ? 'no' : longestKeyword(key, SAVING) ? 'tk' : longestKeyword(key, INCOME) ? 'thu' : 'chi'));

	return {
		at,
		note,
		amount: amount.value,
		kind,
		category: guessCategory(note, kind, ctx.categories, ctx.history),
		guessed: amount.guessed,
	};
}

/** Mỗi dòng là một giao dịch; lệch nhau 1 giây để giữ đúng thứ tự. */
export function parseText(text: string, ctx: Context): { entries: Parsed[]; failed: string[] } {
	const entries: Parsed[] = [];
	const failed: string[] = [];
	for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
		const p = parseLine(line, { ...ctx, now: addSeconds(ctx.now, entries.length) });
		if (p) entries.push(p);
		else failed.push(line);
	}
	return { entries, failed };
}
