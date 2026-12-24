import type { ReactNode } from 'react';
import { type Data, KIND_NAME, type Kind } from '../lib/types.ts';
import { type Total, lines, total } from '../lib/stats.ts';
import { plainMoney, vnd } from '../lib/money.ts';

export const TARGET_NAME: Record<Kind, string> = { thu: 'Mục tiêu', chi: 'Ngân sách', no: 'Mục tiêu', tk: 'Mục tiêu' };

export function verdict(kind: Kind, t: Total): string {
	const gap = vnd(Math.abs(t.diff));
	if (kind === 'chi') return t.diff < 0 ? `Vượt ngân sách ${gap}` : `Trong ngân sách, còn ${gap}`;
	if (t.diff === 0) return 'Đúng bằng mục tiêu';
	return t.diff > 0 ? `Vượt mục tiêu ${gap}` : `Chưa đạt mục tiêu, thiếu ${gap}`;
}

const signed = (n: number) => (n > 0 ? '+' : '') + plainMoney(n);
const tone = (n: number) => (n < 0 ? 'bad' : n > 0 ? 'good' : undefined);

interface Props {
	data: Data;
	kind: Kind;
	period: string;
	onPick(category: string): void;
	onTarget(): void;
	children?: ReactNode;
}

/** Một nhóm như trong sheet: bảng mục tiêu, thực tế, chênh lệch, và phần biểu đồ bên cạnh. */
export function Group({ data, kind, period, onPick, onTarget, children }: Props) {
	const list = lines(data, kind, period);
	const t = total(data, kind, period);
	return (
		<section className={`group ${kind}`}>
			<h2>{KIND_NAME[kind]}</h2>
			<div className={children ? 'card split' : 'card'}>
				<div>
					<p className="verdict">
						{t.percent === null ? (
							<button type="button" className="link" onClick={onTarget}>
								Nhập {TARGET_NAME[kind].toLowerCase()} để so sánh
							</button>
						) : (
							<span className={tone(t.diff)}>{verdict(kind, t)}</span>
						)}
					</p>
					<div className={period.length === 4 ? 'scroll year' : 'scroll'}>
						<table className="compare">
							<thead>
								<tr>
									<th scope="col">Danh mục</th>
									<th scope="col">{TARGET_NAME[kind]}</th>
									<th scope="col">Thực tế</th>
									<th scope="col">Chênh lệch</th>
								</tr>
							</thead>
							<tbody>
								{list.map((l) => (
									<tr key={l.name}>
										<th scope="row">
											{l.actual ? (
												<button type="button" onClick={() => onPick(l.name)}>
													{l.name}
												</button>
											) : (
												l.name
											)}
										</th>
										<td>{plainMoney(l.target)}</td>
										<td className="actual">{plainMoney(l.actual)}</td>
										<td className={t.target ? tone(l.diff) : undefined}>{t.target ? signed(l.diff) : ''}</td>
									</tr>
								))}
							</tbody>
							<tfoot>
								<tr>
									<th scope="row">Tổng</th>
									<td>{plainMoney(t.target)}</td>
									<td className="actual">{plainMoney(t.actual)}</td>
									<td className={t.target ? tone(t.diff) : undefined}>{t.target ? signed(t.diff) : ''}</td>
								</tr>
							</tfoot>
						</table>
					</div>
				</div>
				{children && <div>{children}</div>}
			</div>
		</section>
	);
}
