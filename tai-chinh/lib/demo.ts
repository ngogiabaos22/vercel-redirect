import type { Budgets, Categories, Data, Entry, Tx } from './types.ts';
import { type Store, baseId, notFound, withIds } from './store.ts';
import { addMonths, daysInMonth, nowVN } from './time.ts';

const categories: Categories = {
	thu: ['Lương', 'Lương freelancer', 'MMO', 'Thu đầu tư', 'Thu nhập khác'].map((name) => ({ name, main: name !== 'Thu nhập khác' })),
	chi: ['Chi phí hằng ngày', 'Thuê nhà', 'Ăn uống', 'Học tập', 'Bảo hiểm', 'Internet/ điện thoại', 'Giải trí', 'Xăng xe', 'Chi phí khác'].map(
		(name) => ({ name, main: name !== 'Giải trí' }),
	),
};

/** Dữ liệu bịa để xem thử giao diện (npm run demo). Không đọc hay ghi sheet thật. */
function sample(): Entry[] {
	let seed = 7;
	const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const out: Entry[] = [];
	const now = nowVN();
	const push = (month: string, day: number, hour: number, note: string, amount: number, category: string, kind: 'thu' | 'chi' = 'chi') => {
		const at = `${month}-${String(Math.min(day, daysInMonth(month))).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}:00`;
		if (at <= now) out.push({ at, note, amount, kind, category });
	};
	const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
	for (let i = 13; i >= 0; i--) {
		const m = addMonths(now.slice(0, 7), -i);
		push(m, 5, 9, 'lương', 12_000_000, 'Lương', 'thu');
		if (rnd() > 0.45) push(m, 19, 20, 'làm web', Math.round(2 + rnd() * 5) * 1_000_000, 'Lương freelancer', 'thu');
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

export class MemoryStore implements Store {
	private entries: Entry[];
	private budgets: Budgets;
	constructor(entries = sample(), budgets: Budgets = { 'Thuê nhà': 3_000_000, 'Ăn uống': 2_000_000, 'Xăng xe': 300_000, 'Giải trí': 400_000 }) {
		this.entries = entries;
		this.budgets = budgets;
	}
	async load(): Promise<Data> {
		return { txs: withIds(this.entries), categories, budgets: { ...this.budgets }, skipped: 0 };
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
	async saveBudgets(budgets: Budgets) {
		this.budgets = budgets;
	}
}
