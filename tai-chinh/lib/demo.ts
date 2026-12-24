import { type Categories, type Data, type Entry, type Kind, type Targets, type Tx, targetKey } from './types.ts';
import { type Store, baseId, notFound, withIds } from './store.ts';
import { addMonths, daysInMonth, nowVN } from './time.ts';

const categories: Categories = {
	thu: ['Lương', 'Lương freelancer', 'MMO', 'Thu đầu tư', 'Thu nhập khác'].map((name) => ({ name, main: name !== 'Thu nhập khác' })),
	chi: ['Chi phí hằng ngày', 'Thuê nhà', 'Ăn uống', 'Học tập', 'Bảo hiểm', 'Internet/ điện thoại', 'Giải trí', 'Xăng xe', 'Chi phí khác'].map(
		(name) => ({ name, main: name !== 'Giải trí' }),
	),
	no: ['Trả ngân hàng', 'Thẻ tín dụng', 'Nợ khác'].map((name) => ({ name, main: true })),
	tk: ['Quỹ khẩn cấp', 'Nghỉ hưu', 'Kỳ nghỉ', 'Giáo dục', 'Mua nhà', 'Tiết kiệm khác'].map((name) => ({ name, main: true })),
};

/** Dữ liệu bịa để xem thử giao diện (npm run demo). Không đọc hay ghi sheet thật. */
function sample(): Entry[] {
	let seed = 7;
	const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const out: Entry[] = [];
	const now = nowVN();
	const push = (month: string, day: number, hour: number, note: string, amount: number, category: string, kind: Kind = 'chi') => {
		const at = `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00`;
		if (at <= now) out.push({ at, note, amount, kind, category });
	};
	const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
	for (let i = 13; i >= 0; i--) {
		const m = addMonths(now.slice(0, 7), -i);
		push(m, 5, 9, 'lương', 12_000_000, 'Lương', 'thu');
		if (rnd() > 0.45) push(m, 19, 20, 'làm web', Math.round(2 + rnd() * 5) * 1_000_000, 'Lương freelancer', 'thu');
		push(m, 6, 9, 'góp hằng tháng', 1_500_000, 'Quỹ khẩn cấp', 'tk');
		push(m, 6, 10, 'góp hằng tháng', 500_000 + (i % 3) * 250_000, 'Mua nhà', 'tk');
		if (i > 2) push(m, 10, 9, 'thanh toán thẻ', 900_000, 'Thẻ tín dụng', 'no');
		push(m, 10, 10, 'trả góp', 600_000, 'Trả ngân hàng', 'no');
		push(m, 2, 8, 'thuê trọ', 2_500_000, 'Thuê nhà');
		push(m, 11, 19, 'tiền điện', Math.round(280 + rnd() * 160) * 1000, 'Thuê nhà');
		push(m, 8, 10, 'cước wifi', 220_000, 'Internet/ điện thoại');
		if (rnd() > 0.5) push(m, 14, 21, 'khoá học', 600_000, 'Học tập');
		for (let d = 1; d <= daysInMonth(m); d++) {
			if (rnd() > 0.12) push(m, d, 12, 'ăn trưa', pick([30, 35, 35, 40, 45]) * 1000, 'Ăn uống');
			if (rnd() > 0.5) push(m, d, 19, 'ăn tối', pick([30, 45, 60, 80]) * 1000, 'Ăn uống');
			if (rnd() > 0.75) push(m, d, 15, 'cafe', pick([25, 35, 55]) * 1000, 'Ăn uống');
			if (d % 8 === 3) push(m, d, 7, 'đổ xăng', 70_000, 'Xăng xe');
			if (rnd() > 0.93) push(m, d, 20, pick(['xem phim', 'chơi bi a']), pick([90, 120, 180]) * 1000, 'Giải trí');
			if (rnd() > 0.95) push(m, d, 17, pick(['cắt tóc', 'quà sinh nhật', 'mua áo']), pick([80, 250, 420]) * 1000, 'Chi phí khác');
		}
	}
	return out;
}

function sampleTargets(): Targets {
	const year = Number(nowVN().slice(0, 4));
	const plan: [Kind, string, number][] = [
		['thu', 'Lương', 12_000_000], ['thu', 'Lương freelancer', 3_000_000],
		['chi', 'Thuê nhà', 3_000_000], ['chi', 'Ăn uống', 2_000_000], ['chi', 'Học tập', 500_000], ['chi', 'Internet/ điện thoại', 250_000],
		['chi', 'Giải trí', 300_000], ['chi', 'Xăng xe', 300_000], ['chi', 'Chi phí khác', 500_000],
		['no', 'Trả ngân hàng', 600_000], ['no', 'Thẻ tín dụng', 900_000],
		['tk', 'Quỹ khẩn cấp', 1_500_000], ['tk', 'Mua nhà', 1_000_000],
	];
	return Object.fromEntries([year - 1, year].flatMap((y) => plan.map(([k, c, v]) => [targetKey(String(y), k, c), new Array<number>(12).fill(v)])));
}

export class MemoryStore implements Store {
	private entries: Entry[];
	private targets: Targets;
	constructor(entries?: Entry[]) {
		this.entries = entries ?? sample();
		this.targets = entries ? {} : sampleTargets();
	}
	async load(): Promise<Data> {
		return { txs: withIds(this.entries), categories, targets: this.targets, skipped: 0 };
	}
	async add(entries: Entry[]): Promise<Tx[]> {
		const ids = new Set(this.entries.map(baseId));
		this.entries.push(...entries.filter((e) => !ids.has(baseId(e))));
		return entries.map((e) => ({ ...e, id: baseId(e) }));
	}
	private index(id: string) {
		const i = withIds(this.entries).findIndex((t) => t.id === id);
		if (i < 0) throw notFound();
		return i;
	}
	async update(id: string, entry: Entry): Promise<Tx> {
		this.entries[this.index(id)] = entry;
		return { ...entry, id: baseId(entry) };
	}
	async remove(id: string): Promise<Tx> {
		return { ...this.entries.splice(this.index(id), 1)[0], id };
	}
	async saveTargets(targets: Targets) {
		this.targets = targets;
	}
}
