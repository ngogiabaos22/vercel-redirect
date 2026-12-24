import type { Budgets, Categories, Kind, Tx } from './types.ts';
import { addMonths, daysInMonth } from './time.ts';

export const sum = (txs: Tx[], kind: Kind) => txs.reduce((s, t) => (t.kind === kind ? s + t.amount : s), 0);
export const within = (txs: Tx[], prefix: string) => txs.filter((t) => t.at.startsWith(prefix));

export interface CategoryLine {
	name: string;
	amount: number;
	budget: number;
}

export function byCategory(txs: Tx[], kind: Kind, budgets: Budgets = {}): CategoryLine[] {
	const m = new Map<string, number>();
	for (const t of txs) if (t.kind === kind) m.set(t.category, (m.get(t.category) ?? 0) + t.amount);
	if (kind === 'chi') for (const [name, b] of Object.entries(budgets)) if (b > 0 && !m.has(name)) m.set(name, 0);
	return [...m]
		.map(([name, amount]) => ({ name, amount, budget: (kind === 'chi' && budgets[name]) || 0 }))
		.sort((a, b) => b.amount - a.amount || b.budget - a.budget);
}

export function byDay(txs: Tx[], month: string, kind: Kind): number[] {
	const days = new Array<number>(daysInMonth(month)).fill(0);
	for (const t of txs) if (t.kind === kind && t.at.startsWith(month)) days[Number(t.at.slice(8, 10)) - 1] += t.amount;
	return days;
}

export function byMonth(txs: Tx[], year: string): { month: string; thu: number; chi: number }[] {
	return Array.from({ length: 12 }, (_, i) => {
		const month = `${year}-${String(i + 1).padStart(2, '0')}`;
		const list = within(txs, month);
		return { month, thu: sum(list, 'thu'), chi: sum(list, 'chi') };
	});
}

/** Chi tháng trước; nếu đang ở tháng hiện tại thì chỉ tính tới cùng ngày để so cho công bằng. */
export function previousSpending(txs: Tx[], month: string, now: string): { amount: number; partial: boolean } {
	const prev = within(txs, addMonths(month, -1));
	const partial = month === now.slice(0, 7);
	const day = now.slice(8, 10);
	return { amount: sum(partial ? prev.filter((t) => t.at.slice(8, 10) <= day) : prev, 'chi'), partial };
}

export function essentialShare(txs: Tx[], categories: Categories): number | null {
	const total = sum(txs, 'chi');
	if (!total) return null;
	const main = new Set(categories.chi.filter((c) => c.main).map((c) => c.name));
	return sum(txs.filter((t) => main.has(t.category)), 'chi') / total;
}
