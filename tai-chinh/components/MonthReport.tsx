import type { Data, Kind } from '../lib/types.ts';
import { cumulative, dailyAllowance, lines, mainPart, previousSpending, sum, total, within } from '../lib/stats.ts';
import { compact, vnd } from '../lib/money.ts';
import { Columns } from './Columns.tsx';
import { Group } from './Group.tsx';
import { Summary } from './Summary.tsx';

interface Props {
	data: Data;
	month: string;
	now: string;
	onPick(kind: Kind, category: string): void;
	onTarget(): void;
}

const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export function MonthReport({ data, month, now, onPick, onTarget }: Props) {
	const txs = within(data.txs, month);
	const thu = sum(txs, 'thu');
	const chi = sum(txs, 'chi');
	const budget = total(data, 'chi', month).target;
	const running = cumulative(data.txs, month, now);
	const mainThu = mainPart(data, 'thu', month);
	const needed = mainPart(data, 'chi', month);
	const previous = previousSpending(data.txs, month, now);
	const change = chi - previous.amount;
	const daily = month === now.slice(0, 7) ? dailyAllowance(data, now) : null;
	const income = lines(data, 'thu', month)
		.filter((l) => l.actual)
		.sort((a, b) => b.actual - a.actual);
	const group = (kind: Kind) => ({ data, kind, period: month, onTarget, onPick: (c: string) => onPick(kind, c) });

	return (
		<>
			<Summary
				data={data}
				period={month}
				note={daily === null ? undefined : daily > 0 ? `Mỗi ngày còn chi được ${vnd(daily)} tới hết tháng` : 'Đã dùng hết ngân sách chi của tháng'}
			/>

			<Group {...group('thu')}>
				{thu > 0 ? (
					<>
						<h3>Cơ cấu thu nhập</h3>
						<ul className="shares">
							{income.map((l) => (
								<li key={l.name}>
									<span className="row">
										<span>{l.name}</span>
										<b>{percent(l.actual, thu)}%</b>
									</span>
									<span className="meter" aria-hidden>
										<i style={{ width: `${(l.actual / thu) * 100}%` }} />
									</span>
								</li>
							))}
						</ul>
						<dl className="facts">
							<div>
								<dt>Thu nhập chính</dt>
								<dd>{vnd(mainThu)}</dd>
							</div>
							<div>
								<dt>Thu nhập khác</dt>
								<dd>{vnd(thu - mainThu)}</dd>
							</div>
						</dl>
					</>
				) : (
					<p className="muted">Tháng này chưa có khoản thu nào.</p>
				)}
			</Group>

			<Group {...group('chi')}>
				{chi > 0 ? (
					<>
						<h3>Chi cộng dồn trong tháng</h3>
						<Columns
							kind="chi"
							values={running}
							targets={running.map(() => budget)}
							targetName="Ngân sách"
							label={(i) => String(i + 1)}
							showLabel={(i) => i === 0 || (i + 1) % 5 === 0}
							read={(i) => (running[i] === null ? `Ngày ${i + 1} chưa tới` : `Đến hết ngày ${i + 1} đã chi ${vnd(running[i]!)}`)}
							hint={
								previous.amount && change
									? `${change > 0 ? 'Nhiều' : 'Ít'} hơn ${previous.partial ? 'cùng kỳ ' : ''}tháng trước ${vnd(Math.abs(change))}`
									: 'Chạm vào một ngày để xem số đã chi'
							}
						/>
						<dl className="facts">
							<div>
								<dt>Cần thiết</dt>
								<dd>
									{vnd(needed)} <small>{percent(needed, chi)}%</small>
								</dd>
							</div>
							<div>
								<dt>Không cần thiết</dt>
								<dd>
									{vnd(chi - needed)} <small>{100 - percent(needed, chi)}%</small>
								</dd>
							</div>
							{thu > 0 && (
								<div>
									<dt>So với thu nhập</dt>
									<dd>
										{percent(chi, thu)}% <small>của {compact(thu)}</small>
									</dd>
								</div>
							)}
						</dl>
					</>
				) : (
					<p className="muted">Tháng này chưa có khoản chi nào.</p>
				)}
			</Group>

			<div className="side-by-side">
				<Group {...group('no')} />
				<Group {...group('tk')} />
			</div>
		</>
	);
}
