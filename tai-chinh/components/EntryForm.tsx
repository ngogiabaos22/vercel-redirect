import { useRef, useState } from 'react';
import type { Data, Entry, Kind } from '../lib/types.ts';
import { readDigits } from '../lib/money.ts';
import { nowVN } from '../lib/time.ts';
import { KindPicker } from './KindPicker.tsx';
import { MoneyInput } from './MoneyInput.tsx';

interface Props {
	data: Data;
	onAdd(entry: Entry): Promise<boolean>;
}

/** Form nhập tay. Ghi xong giữ lại loại, danh mục và ngày để nhập tiếp khoản sau cho nhanh. */
export function EntryForm({ data, onAdd }: Props) {
	const [kind, setKind] = useState<Kind>('chi');
	const [amount, setAmount] = useState('');
	const [picked, setPicked] = useState<Partial<Record<Kind, string>>>({});
	const [note, setNote] = useState('');
	const [date, setDate] = useState(''); // rỗng là hôm nay, kể cả khi trang mở qua nửa đêm
	const [busy, setBusy] = useState(false);
	const first = useRef<HTMLInputElement>(null);

	const names = data.categories[kind].map((c) => c.name);
	const category = names.find((n) => n === picked[kind]) ?? '';
	const value = readDigits(amount);
	const missing = !value ? 'Nhập số tiền' : !category ? 'Chọn danh mục' : '';

	async function submit() {
		if (missing || busy) return;
		setBusy(true);
		const now = nowVN();
		const entry: Entry = {
			at: (date || now.slice(0, 10)) + now.slice(10),
			note: note.trim(),
			amount: value,
			kind,
			category,
		};
		if (await onAdd(entry)) {
			setAmount('');
			setNote('');
			first.current?.focus();
		}
		setBusy(false);
	}

	return (
		<form
			className="card entry"
			onSubmit={(e) => {
				e.preventDefault();
				submit();
			}}
		>
			<KindPicker value={kind} onChange={setKind} />
			<div className="fields">
				<label>
					Số tiền
					<MoneyInput id="new-amount" value={amount} onChange={setAmount} inputRef={first} />
				</label>
				<label>
					Danh mục
					<select id="new-category" value={category} onChange={(e) => setPicked({ ...picked, [kind]: e.target.value })}>
						<option value="" disabled>
							Chọn
						</option>
						{names.map((n) => (
							<option key={n}>{n}</option>
						))}
					</select>
				</label>
				<label>
					Ngày
					<input id="new-date" type="date" value={date || nowVN().slice(0, 10)} onChange={(e) => setDate(e.target.value === nowVN().slice(0, 10) ? '' : e.target.value)} />
				</label>
				<label className="note-field">
					Nội dung
					<input id="new-note" maxLength={200} placeholder="Không bắt buộc" autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} />
				</label>
				<button type="submit" className="primary" disabled={!!missing || busy}>
					{busy ? 'Đang ghi' : missing || 'Ghi'}
				</button>
			</div>
		</form>
	);
}
