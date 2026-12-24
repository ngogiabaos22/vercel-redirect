import { useState } from 'react';
import { type Data, KINDS, KIND_NAME, type Kind, type Targets, targetKey } from '../lib/types.ts';
import { lines, targetOf } from '../lib/stats.ts';
import { compact, moneyText, readDigits, vnd } from '../lib/money.ts';
import { addMonths, monthLabel } from '../lib/time.ts';
import { TARGET_NAME } from './Group.tsx';
import { MoneyInput } from './MoneyInput.tsx';

/** Số đang gõ dở của một tháng, khoá là "nhóm|danh mục". */
export type Draft = Record<string, string>;
type Scope = 'one' | 'rest' | 'year';

interface Props {
	data: Data;
	month: string;
	/** Giữ ở trang chính để chuyển tháng hay chuyển tab không mất số đang gõ */
	draft: Draft;
	onDraft(d: Draft): void;
	onSave(t: Targets): Promise<boolean>;
}

export function TargetView({ data, month, draft, onDraft, onSave }: Props) {
	const year = month.slice(0, 4);
	const index = Number(month.slice(5)) - 1;
	const fresh = !Object.entries(data.targets).some(([k, v]) => k.startsWith(`${year}|`) && v.some(Boolean));
	const [scope, setScope] = useState<Scope>(fresh ? 'year' : 'one');
	const [busy, setBusy] = useState(false);

	const previous = addMonths(month, -1);
	const all = KINDS.flatMap((kind) => data.categories[kind].map((c) => ({ kind, name: c.name, key: `${kind}|${c.name}` })));
	const value = (kind: Kind, name: string) => draft[`${kind}|${name}`] ?? moneyText(targetOf(data, kind, name, month));
	const sumOf = (kind: Kind) => data.categories[kind].reduce((s, c) => s + readDigits(value(kind, c.name)), 0);
	const rest = sumOf('thu') - sumOf('chi') - sumOf('no') - sumOf('tk');
	const canCopy = all.every((r) => !readDigits(value(r.kind, r.name))) && all.some((r) => targetOf(data, r.kind, r.name, previous));

	async function save() {
		setBusy(true);
		const next: Targets = { ...data.targets };
		for (const r of all) {
			const key = targetKey(year, r.kind, r.name);
			const months = [...(next[key] ?? new Array<number>(12).fill(0))];
			const v = readDigits(value(r.kind, r.name));
			for (let i = 0; i < 12; i++) if (scope === 'year' || i === index || (scope === 'rest' && i > index)) months[i] = v;
			if (months.some(Boolean)) next[key] = months;
			else delete next[key];
		}
		if (await onSave(next)) onDraft({});
		setBusy(false);
	}

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<div className="targets">
				{KINDS.map((kind) => {
					const before = new Map(lines(data, kind, previous).map((l) => [l.name, l.actual]));
					return (
						<section key={kind} className={`group ${kind}`}>
							<h2>{KIND_NAME[kind]}</h2>
							<div className="card">
								{data.categories[kind].map((c, i) => (
									<label className="line" key={c.name} htmlFor={`t-${kind}-${i}`}>
										<span>
											{c.name}
											{!!before.get(c.name) && <small>Tháng trước {compact(before.get(c.name)!)}</small>}
										</span>
										<MoneyInput id={`t-${kind}-${i}`} value={value(kind, c.name)} onChange={(v) => onDraft({ ...draft, [`${kind}|${c.name}`]: v })} />
									</label>
								))}
								<p className="line sum">
									<span>Tổng {TARGET_NAME[kind].toLowerCase()}</span>
									<b>{vnd(sumOf(kind))}</b>
								</p>
							</div>
						</section>
					);
				})}
			</div>
			<div className="card save-bar">
				<p>
					<span>{rest < 0 ? 'Kế hoạch đang vượt thu nhập' : 'Thu nhập chưa phân bổ'}</span>
					<strong className={rest < 0 ? 'bad' : undefined}>{vnd(Math.abs(rest))}</strong>
				</p>
				{canCopy && (
					<button
						type="button"
						onClick={() => onDraft(Object.fromEntries(all.map((r) => [r.key, moneyText(targetOf(data, r.kind, r.name, previous))])))}
					>
						Chép từ tháng {monthLabel(previous)}
					</button>
				)}
				<label>
					Dùng cho
					<select id="scope" value={scope === 'rest' && index === 11 ? 'one' : scope} onChange={(e) => setScope(e.target.value as Scope)}>
						<option value="one">Chỉ tháng {monthLabel(month)}</option>
						{index < 11 && <option value="rest">Tháng {index + 1} đến hết năm {year}</option>}
						<option value="year">Cả 12 tháng năm {year}</option>
					</select>
				</label>
				<button type="submit" className="primary" disabled={busy}>
					{busy ? 'Đang lưu' : 'Lưu mục tiêu'}
				</button>
			</div>
		</form>
	);
}
