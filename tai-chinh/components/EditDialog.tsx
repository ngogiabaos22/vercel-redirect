import { useState } from 'react';
import type { Data, Entry, Kind, Tx } from '../lib/types.ts';
import { moneyText, readDigits } from '../lib/money.ts';
import { Dialog } from './Dialog.tsx';
import { KindPicker } from './KindPicker.tsx';
import { MoneyInput } from './MoneyInput.tsx';

interface Props {
	tx: Tx;
	data: Data;
	onSave(entry: Entry): Promise<boolean>;
	onDelete(): Promise<boolean>;
	onClose(): void;
}

export function EditDialog({ tx, data, onSave, onDelete, onClose }: Props) {
	const [note, setNote] = useState(tx.note);
	const [amount, setAmount] = useState(moneyText(tx.amount));
	const [kind, setKind] = useState<Kind>(tx.kind);
	const [category, setCategory] = useState(tx.category);
	const [date, setDate] = useState(tx.at.slice(0, 10));
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);

	const names = data.categories[kind].map((c) => c.name);
	const value = readDigits(amount);
	const valid = value > 0 && !!date && names.includes(category);

	async function run(action: () => Promise<boolean>) {
		setBusy(true);
		if (!(await action())) setBusy(false);
	}

	return (
		<Dialog
			title="Sửa giao dịch"
			onClose={onClose}
			onSubmit={() => valid && run(() => onSave({ at: date + tx.at.slice(10), note: note.trim(), amount: value, kind, category }))}
		>
			<KindPicker value={kind} onChange={setKind} />
			<label>
				Số tiền
				<MoneyInput id="edit-amount" value={amount} onChange={setAmount} />
			</label>
			<label>
				Danh mục
				<select id="edit-category" value={names.includes(category) ? category : ''} onChange={(e) => setCategory(e.target.value)}>
					<option value="" disabled>
						Chọn
					</option>
					{names.map((n) => (
						<option key={n}>{n}</option>
					))}
				</select>
			</label>
			<label>
				Nội dung
				<input id="edit-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
			</label>
			<label>
				Ngày
				<input id="edit-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
			</label>
			{confirming ? (
				<div className="actions">
					<button type="button" className="danger" disabled={busy} onClick={() => run(onDelete)}>
						Xoá khỏi sheet
					</button>
					<button type="button" disabled={busy} onClick={() => setConfirming(false)}>
						Giữ lại
					</button>
				</div>
			) : (
				<div className="actions">
					<button type="submit" className="primary" disabled={!valid || busy}>
						Lưu
					</button>
					<button type="button" onClick={onClose}>
						Đóng
					</button>
					<button type="button" className="quiet" onClick={() => setConfirming(true)}>
						Xoá
					</button>
				</div>
			)}
		</Dialog>
	);
}
