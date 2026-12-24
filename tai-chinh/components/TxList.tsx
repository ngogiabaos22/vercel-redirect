import { KIND_NAME, type Tx } from '../lib/types.ts';
import { sum } from '../lib/stats.ts';
import { vnd } from '../lib/money.ts';
import { dayLabel, weekday } from '../lib/time.ts';

export function TxList({ txs, onEdit }: { txs: Tx[]; onEdit(t: Tx): void }) {
	const days = new Map<string, Tx[]>();
	for (const t of txs) {
		const d = t.at.slice(0, 10);
		days.set(d, [...(days.get(d) ?? []), t]);
	}
	return (
		<div className="list">
			{[...days].map(([d, items]) => {
				const chi = sum(items, 'chi');
				return (
					<section key={d}>
						<h3>
							<span>
								{weekday(d)}, {dayLabel(d)}
							</span>
							{items.length > 1 && chi > 0 && <span>chi {vnd(chi)}</span>}
						</h3>
						<ul>
							{items.map((t) => (
								<li key={t.id}>
									<button type="button" onClick={() => onEdit(t)}>
										<span className={`dot ${t.kind}`} aria-hidden />
										<span className="what">
											<span>{t.note || t.category}</span>
											<small>
												{KIND_NAME[t.kind]}
												{t.note && ` · ${t.category}`}
											</small>
										</span>
										<b className="num">
											{t.kind === 'thu' ? '+' : '−'}
											{vnd(t.amount)}
										</b>
									</button>
								</li>
							))}
						</ul>
					</section>
				);
			})}
		</div>
	);
}
