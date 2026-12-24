import { useState } from 'react';
import { vnd } from '../lib/money.ts';

interface Props {
	month: string;
	days: number[];
	today: string;
	selected: number | null;
	onSelect(day: number | null): void;
}

/** Chi từng ngày trong tháng. Bấm vào một ngày để chỉ xem ngày đó. */
export function DayBars({ month, days, today, selected, onSelect }: Props) {
	const [hover, setHover] = useState<number | null>(null);
	const max = Math.max(...days);
	const peak = days.indexOf(max) + 1;
	const shown = hover ?? selected ?? peak;
	const m = Number(month.slice(5));
	if (!max) return null;
	return (
		<div className="days">
			<p className="days-read" aria-live="polite">
				{hover === null && selected === null ? 'Chi nhiều nhất ngày ' : 'Ngày '}
				{shown}/{m}: <b>{vnd(days[shown - 1])}</b>
			</p>
			<div className="days-plot" role="group" aria-label={`Chi từng ngày tháng ${m}`} onPointerLeave={() => setHover(null)}>
				{days.map((v, i) => {
					const d = i + 1;
					const date = `${month}-${String(d).padStart(2, '0')}`;
					return (
						<button
							key={d}
							type="button"
							className={[d === shown && 'on', d === selected && 'picked'].filter(Boolean).join(' ')}
							aria-pressed={d === selected}
							aria-label={`Ngày ${d}: ${vnd(v)}`}
							disabled={date > today}
							onPointerEnter={() => setHover(d)}
							onFocus={() => setHover(d)}
							onBlur={() => setHover(null)}
							onClick={() => onSelect(d === selected ? null : d)}
						>
							<i style={{ height: v ? `max(3px, ${(v / max) * 100}%)` : 0 }} />
							<small>{d === 1 || d % 5 === 0 ? d : ''}</small>
						</button>
					);
				})}
			</div>
		</div>
	);
}
