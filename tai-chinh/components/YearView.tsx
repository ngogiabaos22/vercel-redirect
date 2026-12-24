import { useState } from 'react';
import type { Tx } from '../lib/types.ts';
import { byCategory, byMonth, within } from '../lib/stats.ts';
import { compact, vnd } from '../lib/money.ts';

/** Mốc trục tròn số: 1, 2 hoặc 5 nhân lũy thừa 10. */
function ticks(max: number): number[] {
	const raw = max / 3;
	const p = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw)!;
	const out = [0];
	while (out.at(-1)! < max) out.push(out.at(-1)! + step);
	return out;
}

export function YearView({ txs, year, onMonth }: { txs: Tx[]; year: string; onMonth(m: string): void }) {
	const [hover, setHover] = useState<number | null>(null);
	const months = byMonth(txs, year);
	const max = Math.max(...months.flatMap((m) => [m.thu, m.chi]));
	const list = within(txs, year);
	if (!max) return null;
	const axis = ticks(max);
	const top = axis.at(-1)!;
	const h = hover === null ? null : months[hover];

	return (
		<>
			<section className="card">
				<div className="head">
					<h2>Thu và chi từng tháng</h2>
					<p className="legend">
						<span>
							<i className="dot thu" /> Thu
						</span>
						<span>
							<i className="dot chi" /> Chi
						</span>
					</p>
				</div>
				<p className="read" aria-live="polite">
					{h ? `Tháng ${hover! + 1}: thu ${vnd(h.thu)}, chi ${vnd(h.chi)}, còn ${vnd(h.thu - h.chi)}` : 'Bấm vào một tháng để xem chi tiết tháng đó.'}
				</p>
				<div className="year-plot" onPointerLeave={() => setHover(null)}>
					<div className="axis" aria-hidden>
						{axis.map((t) => (
							<span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
								{compact(t)}
							</span>
						))}
					</div>
					<div className="grid" aria-hidden>
						{axis.map((t) => (
							<i key={t} style={{ bottom: `${(t / top) * 100}%` }} />
						))}
					</div>
					<div className="cols">
						{months.map((m, i) => (
							<button
								key={m.month}
								type="button"
								aria-label={`Tháng ${i + 1}: thu ${vnd(m.thu)}, chi ${vnd(m.chi)}`}
								onPointerEnter={() => setHover(i)}
								onFocus={() => setHover(i)}
								onBlur={() => setHover(null)}
								onClick={() => onMonth(m.month)}
							>
								<span className="pair">
									<i className="thu" style={{ height: `${(m.thu / top) * 100}%` }} />
									<i className="chi" style={{ height: `${(m.chi / top) * 100}%` }} />
								</span>
								<small>{i + 1}</small>
							</button>
						))}
					</div>
				</div>
			</section>

			<section className="card">
				<h2>Bảng cả năm</h2>
				<div className="scroll" tabIndex={0} role="region" aria-label="Bảng thu chi theo danh mục và tháng">
					<table>
						<thead>
							<tr>
								<th scope="col">Danh mục</th>
								{months.map((m, i) => (
									<th scope="col" key={m.month}>
										T{i + 1}
									</th>
								))}
								<th scope="col">Cả năm</th>
							</tr>
						</thead>
						{(['thu', 'chi'] as const).map((kind) => (
							<tbody key={kind}>
								<tr className="total">
									<th scope="row">{kind === 'thu' ? 'Tổng thu' : 'Tổng chi'}</th>
									{months.map((m) => (
										<td key={m.month}>{m[kind] ? compact(m[kind]) : ''}</td>
									))}
									<td>{compact(months.reduce((s, m) => s + m[kind], 0))}</td>
								</tr>
								{byCategory(list, kind).map((c) => (
									<tr key={c.name}>
										<th scope="row">{c.name}</th>
										{months.map((m) => {
											const v = list.reduce((s, t) => (t.kind === kind && t.category === c.name && t.at.startsWith(m.month) ? s + t.amount : s), 0);
											return <td key={m.month}>{v ? compact(v) : ''}</td>;
										})}
										<td>{compact(c.amount)}</td>
									</tr>
								))}
							</tbody>
						))}
					</table>
				</div>
			</section>
		</>
	);
}
