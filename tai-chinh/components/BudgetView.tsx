import { useState } from 'react';
import type { Budgets, Data } from '../lib/types.ts';
import { byCategory, within } from '../lib/stats.ts';
import { compact, vnd } from '../lib/money.ts';
import { addMonths } from '../lib/time.ts';

const group = (s: string) => s.replace(/\D/g, '').replace(/^0+/, '').replace(/\B(?=(\d{3})+$)/g, '.');
const read = (s: string) => Number(s.replace(/\D/g, ''));

export function BudgetView({ data, month, onSave }: { data: Data; month: string; onSave(b: Budgets): Promise<boolean> }) {
	const [draft, setDraft] = useState<Record<string, string>>(() =>
		Object.fromEntries(data.categories.chi.map((c) => [c.name, group(String(data.budgets[c.name] ?? ''))])),
	);
	const [busy, setBusy] = useState(false);

	// Gợi ý từ các tháng có ghi chép trong 3 tháng trước đó
	const past = [1, 2, 3].map((n) => within(data.txs, addMonths(month, -n))).filter((l) => l.some((t) => t.kind === 'chi'));
	const average = (name: string) =>
		past.length ? past.reduce((s, l) => s + (byCategory(l, 'chi').find((c) => c.name === name)?.amount ?? 0), 0) / past.length : 0;
	const total = Object.values(draft).reduce((s, v) => s + read(v), 0);

	return (
		<form
			className="card budget-form"
			onSubmit={async (e) => {
				e.preventDefault();
				setBusy(true);
				await onSave(Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, read(v)])));
				setBusy(false);
			}}
		>
			<h2>Ngân sách mỗi tháng</h2>
			<p className="muted">Áp dụng cho mọi tháng. Bot nhắc khi một danh mục dùng tới 80%. Để trống nếu không muốn đặt.</p>
			{data.categories.chi.map(({ name }, i) => {
				const avg = average(name);
				return (
					<label key={name} htmlFor={`b${i}`}>
						<span>
							{name}
							{avg > 0 && <small>{past.length} tháng trước trung bình {compact(avg)}</small>}
						</span>
						<input
							id={`b${i}`}
							inputMode="numeric"
							placeholder="0"
							value={draft[name] ?? ''}
							onChange={(e) => setDraft({ ...draft, [name]: group(e.target.value) })}
						/>
					</label>
				);
			})}
			<div className="actions">
				<button type="submit" className="primary" disabled={busy}>
					{busy ? 'Đang lưu' : 'Lưu ngân sách'}
				</button>
				<span>Tổng {vnd(total)}</span>
			</div>
		</form>
	);
}
