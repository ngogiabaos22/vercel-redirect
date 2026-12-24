import type { CategoryLine } from '../lib/stats.ts';
import { compact, vnd } from '../lib/money.ts';

function budgetText({ amount, budget }: CategoryLine) {
	const left = budget - amount;
	if (left < 0) return { cls: 'over', text: `Vượt ${compact(-left)} so với ngân sách ${compact(budget)}` };
	if (amount / budget >= 0.8) return { cls: 'near', text: `Sắp hết, còn ${compact(left)} trong ${compact(budget)}` };
	return { cls: '', text: `Còn ${compact(left)} trong ${compact(budget)}` };
}

export function CategoryBars({ lines, onPick }: { lines: CategoryLine[]; onPick(name: string): void }) {
	const max = Math.max(...lines.map((l) => Math.max(l.amount, l.budget)), 1);
	return (
		<ul className="cats">
			{lines.map((l) => {
				const b = l.budget ? budgetText(l) : null;
				return (
					<li key={l.name}>
						<button type="button" onClick={() => onPick(l.name)}>
							<span className="row">
								<span>{l.name}</span>
								<b>{vnd(l.amount)}</b>
							</span>
							<span className="track">
								{l.budget > 0 && <span className="budget" style={{ width: `${(l.budget / max) * 100}%` }} />}
								<span className="fill" style={{ width: `${(l.amount / max) * 100}%` }} />
							</span>
							{b && <small className={b.cls}>{b.text}</small>}
						</button>
					</li>
				);
			})}
		</ul>
	);
}
