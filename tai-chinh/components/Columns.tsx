import { useState } from 'react';
import type { Kind } from '../lib/types.ts';
import { compact } from '../lib/money.ts';

/** Mốc trục tròn số: 1, 2 hoặc 5 nhân lũy thừa 10. */
function ticks(max: number): number[] {
	const raw = max / 3;
	const p = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw)!;
	const out = [0];
	while (out.at(-1)! < max) out.push(out.at(-1)! + step);
	return out;
}

interface Props {
	kind: Kind;
	/** null là ngày chưa tới */
	values: (number | null)[];
	targets: number[];
	targetName: string;
	label(i: number): string;
	/** Nhãn trục, chỉ in ở vài cột khi có nhiều cột */
	showLabel?(i: number): boolean;
	read(i: number): string;
	hint: string;
	onPick?(i: number): void;
}

/** Biểu đồ cột thực tế, kèm vạch mục tiêu ở từng cột. */
export function Columns({ kind, values, targets, targetName, label, showLabel, read, hint, onPick }: Props) {
	const [active, setActive] = useState<number | null>(null);
	const max = Math.max(...values.map((v) => v ?? 0), ...targets);
	if (!max) return null;
	const axis = ticks(max);
	const top = axis.at(-1)!;
	const at = (v: number) => `${(v / top) * 100}%`;
	return (
		<div className={`chart ${kind}`}>
			<p className="legend">
				<span>
					<i className="swatch" /> Thực tế
				</span>
				{targets.some(Boolean) && (
					<span>
						<i className="swatch line-mark" /> {targetName}
					</span>
				)}
			</p>
			<div className="plot" onPointerLeave={() => setActive(null)}>
				<div className="axis" aria-hidden>
					{axis.map((t) => (
						<span key={t} style={{ bottom: at(t) }}>
							{compact(t)}
						</span>
					))}
				</div>
				<div className="grid" aria-hidden>
					{axis.map((t) => (
						<i key={t} style={{ bottom: at(t) }} />
					))}
				</div>
				<div className="cols">
					{values.map((v, i) => (
						<button
							key={i}
							type="button"
							aria-label={read(i)}
							className={active === i ? 'on' : undefined}
							onPointerEnter={() => setActive(i)}
							onFocus={() => setActive(i)}
							onBlur={() => setActive(null)}
							onClick={() => (onPick ? onPick(i) : setActive(i))}
						>
							<span className="area">
								{!!v && <i className="bar" style={{ height: at(v) }} />}
								{targets[i] > 0 && <i className="goal" style={{ bottom: at(targets[i]) }} />}
							</span>
							<small>{!showLabel || showLabel(i) ? label(i) : ''}</small>
						</button>
					))}
				</div>
			</div>
			<p className="read" aria-live="polite">
				{active === null ? hint : read(active)}
			</p>
		</div>
	);
}
