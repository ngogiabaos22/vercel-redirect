import { type Data, KINDS, KIND_NAME } from '../lib/types.ts';
import { total, unallocated, within } from '../lib/stats.ts';
import { compact, vnd } from '../lib/money.ts';
import { TARGET_NAME } from './Group.tsx';

/** Hàng ô tổng ở đầu báo cáo: bốn nhóm và số tiền chưa phân bổ. */
export function Summary({ data, period, note }: { data: Data; period: string; note?: string }) {
	const rest = unallocated(within(data.txs, period));
	return (
		<div className="summary">
			{KINDS.map((k) => {
				const t = total(data, k, period);
				return (
					<div key={k} className={`card tile ${k}`}>
						<span>{KIND_NAME[k]}</span>
						<strong>{vnd(t.actual)}</strong>
						<span className="meter" aria-hidden>
							<i style={{ width: `${Math.min(100, t.percent ?? 0)}%` }} />
						</span>
						<small>{t.percent === null ? `Chưa nhập ${TARGET_NAME[k].toLowerCase()}` : `${t.percent.toLocaleString('vi-VN')}% ${TARGET_NAME[k].toLowerCase()} ${compact(t.target)}`}</small>
					</div>
				);
			})}
			<div className="card tile rest">
				<span>Chưa phân bổ</span>
				<strong>{vnd(rest)}</strong>
				<small>{note ?? 'Thu trừ chi, trả nợ và tiết kiệm'}</small>
			</div>
		</div>
	);
}
