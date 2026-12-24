import { type Data, KINDS, KIND_NAME, type Kind } from '../lib/types.ts';
import { monthsOf, total } from '../lib/stats.ts';
import { vnd } from '../lib/money.ts';
import { Columns } from './Columns.tsx';
import { Group, TARGET_NAME } from './Group.tsx';
import { Summary } from './Summary.tsx';

interface Props {
	data: Data;
	year: string;
	onMonth(m: string): void;
	onPick(kind: Kind, category: string): void;
	onTarget(): void;
}

export function YearView({ data, year, onMonth, onPick, onTarget }: Props) {
	const months = monthsOf(year);
	return (
		<>
			<Summary data={data} period={year} />
			{KINDS.map((kind) => {
				const each = months.map((m) => total(data, kind, m));
				const values = each.map((t) => t.actual);
				// Chỉ tính những tháng có ghi, để tháng chưa tới không kéo trung bình xuống
				const used = values.map((v, i) => ({ v, i })).filter((x) => x.v > 0);
				const high = used.reduce((a, b) => (b.v > a.v ? b : a), used[0]);
				const low = used.reduce((a, b) => (b.v < a.v ? b : a), used[0]);
				return (
					<Group key={kind} data={data} kind={kind} period={year} onTarget={onTarget} onPick={(c) => onPick(kind, c)}>
						{used.length ? (
							<>
								<h3>{KIND_NAME[kind]} từng tháng</h3>
								<Columns
									kind={kind}
									values={values}
									targets={each.map((t) => t.target)}
									targetName={TARGET_NAME[kind]}
									label={(i) => String(i + 1)}
									read={(i) => `Tháng ${i + 1}: ${vnd(values[i])}${each[i].target ? `, ${TARGET_NAME[kind].toLowerCase()} ${vnd(each[i].target)}` : ''}`}
									hint="Bấm vào một tháng để mở báo cáo tháng đó"
									onPick={(i) => onMonth(months[i])}
								/>
								<dl className="facts">
									<div>
										<dt>Trung bình mỗi tháng</dt>
										<dd>{vnd(values.reduce((s, v) => s + v, 0) / used.length)}</dd>
									</div>
									<div>
										<dt>Cao nhất, tháng {high.i + 1}</dt>
										<dd>{vnd(high.v)}</dd>
									</div>
									<div>
										<dt>Thấp nhất, tháng {low.i + 1}</dt>
										<dd>{vnd(low.v)}</dd>
									</div>
								</dl>
							</>
						) : (
							<p className="muted">Năm {year} chưa ghi khoản nào ở nhóm này.</p>
						)}
					</Group>
				);
			})}
		</>
	);
}
