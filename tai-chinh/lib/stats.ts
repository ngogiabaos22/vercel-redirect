import { type Data, type Kind, type Tx, targetKey } from './types.ts';
import { addMonths, daysInMonth } from './time.ts';

export const sum = (txs: Tx[], kind: Kind) => txs.reduce((s, t) => (t.kind === kind ? s + t.amount : s), 0);
export const within = (txs: Tx[], prefix: string) => txs.filter((t) => t.at.startsWith(prefix));

/** Thu trừ chi, trả nợ và tiết kiệm. */
export const unallocated = (txs: Tx[]) => sum(txs, 'thu') - sum(txs, 'chi') - sum(txs, 'no') - sum(txs, 'tk');

/** Mục tiêu của một danh mục trong một tháng (YYYY-MM) hoặc cả năm (YYYY). */
export function targetOf(data: Data, kind: Kind, category: string, period: string): number {
	const months = data.targets[targetKey(period.slice(0, 4), kind, category)] ?? [];
	return period.length > 4 ? (months[Number(period.slice(5, 7)) - 1] ?? 0) : months.reduce((s, v) => s + v, 0);
}

export interface Line {
	name: string;
	target: number;
	actual: number;
	/** Dương là tốt: thu vượt mục tiêu, hoặc chi dưới ngân sách. */
	diff: number;
}

export const diffOf = (kind: Kind, target: number, actual: number) => (kind === 'chi' ? target - actual : actual - target);

/** Bảng mục tiêu, thực tế, chênh lệch theo thứ tự trong tab Cài đặt, thêm danh mục cũ nếu còn giao dịch. */
export function lines(data: Data, kind: Kind, period: string): Line[] {
	const actual = new Map<string, number>(data.categories[kind].map((c) => [c.name, 0]));
	for (const t of within(data.txs, period)) if (t.kind === kind) actual.set(t.category, (actual.get(t.category) ?? 0) + t.amount);
	return [...actual].map(([name, v]) => {
		const target = targetOf(data, kind, name, period);
		return { name, target, actual: v, diff: diffOf(kind, target, v) };
	});
}

export interface Total {
	target: number;
	actual: number;
	diff: number;
	/** null khi chưa đặt mục tiêu */
	percent: number | null;
}

export function total(data: Data, kind: Kind, period: string): Total {
	const list = lines(data, kind, period);
	const target = list.reduce((s, l) => s + l.target, 0);
	const actual = list.reduce((s, l) => s + l.actual, 0);
	return { target, actual, diff: diffOf(kind, target, actual), percent: target ? Math.round((actual / target) * 100) : null };
}

export const monthsOf = (year: string) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);

/** Chi luỹ kế từng ngày; với tháng hiện tại chỉ tính đến hôm nay. */
export function cumulative(txs: Tx[], month: string, now: string): (number | null)[] {
	const days = new Array<number>(daysInMonth(month)).fill(0);
	for (const t of within(txs, month)) if (t.kind === 'chi') days[Number(t.at.slice(8, 10)) - 1] += t.amount;
	let run = 0;
	return days.map((v, i) => {
		run += v;
		return `${month}-${String(i + 1).padStart(2, '0')}` > now.slice(0, 10) ? null : run;
	});
}

/** Chi tháng trước; nếu đang ở tháng hiện tại thì chỉ tính tới cùng ngày để so cho công bằng. */
export function previousSpending(txs: Tx[], month: string, now: string): { amount: number; partial: boolean } {
	const prev = within(txs, addMonths(month, -1));
	const partial = month === now.slice(0, 7);
	const day = now.slice(8, 10);
	return { amount: sum(partial ? prev.filter((t) => t.at.slice(8, 10) <= day) : prev, 'chi'), partial };
}

/** Phần thuộc danh mục được đánh dấu chính hoặc cần thiết trong tab Cài đặt. */
export function mainPart(data: Data, kind: Kind, period: string): number {
	const main = new Set(data.categories[kind].filter((c) => c.main).map((c) => c.name));
	return sum(within(data.txs, period).filter((t) => main.has(t.category)), kind);
}

/** Mỗi ngày còn chi được bao nhiêu tới hết tháng, tính cả hôm nay. null khi chưa đặt ngân sách. */
export function dailyAllowance(data: Data, now: string): number | null {
	const month = now.slice(0, 7);
	const { target, actual } = total(data, 'chi', month);
	if (!target) return null;
	return Math.floor((target - actual) / (daysInMonth(month) - Number(now.slice(8, 10)) + 1));
}
