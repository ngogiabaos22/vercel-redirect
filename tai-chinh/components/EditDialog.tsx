import { useEffect, useRef, useState } from 'react';
import type { Categories, Entry, Kind, Tx } from '../lib/types.ts';

interface Props {
	tx: Tx;
	categories: Categories;
	onSave(entry: Entry): Promise<boolean>;
	onDelete(): Promise<boolean>;
	onClose(): void;
}

const group = (s: string) => s.replace(/\D/g, '').replace(/^0+/, '').replace(/\B(?=(\d{3})+$)/g, '.');

export function EditDialog({ tx, categories, onSave, onDelete, onClose }: Props) {
	const ref = useRef<HTMLDialogElement>(null);
	const [note, setNote] = useState(tx.note);
	const [amount, setAmount] = useState(group(String(tx.amount)));
	const [kind, setKind] = useState<Kind>(tx.kind);
	const [category, setCategory] = useState(tx.category);
	const [date, setDate] = useState(tx.at.slice(0, 10));
	const [confirming, setConfirming] = useState(false);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		const d = ref.current!;
		if (!d.open) d.showModal();
	}, []);

	const names = categories[kind].map((c) => c.name);
	const value = Number(amount.replace(/\D/g, ''));
	const valid = value > 0 && !!date && names.includes(category);

	async function run(action: () => Promise<boolean>) {
		setBusy(true);
		if (!(await action())) setBusy(false);
	}

	return (
		<dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="edit-title">
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (valid) run(() => onSave({ at: date + tx.at.slice(10), note: note.trim(), amount: value, kind, category }));
				}}
			>
				<h2 id="edit-title">Sửa giao dịch</h2>
				<div className="seg" role="group" aria-label="Loại">
					{(['chi', 'thu'] as Kind[]).map((k) => (
						<button
							key={k}
							type="button"
							aria-pressed={kind === k}
							onClick={() => {
								setKind(k);
								if (!categories[k].some((c) => c.name === category)) setCategory(k === tx.kind ? tx.category : '');
							}}
						>
							{k === 'chi' ? 'Chi' : 'Thu'}
						</button>
					))}
				</div>
				<label>
					Số tiền
					<input id="edit-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(group(e.target.value))} />
				</label>
				<label>
					Ghi chú
					<input id="edit-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
				</label>
				<label>
					Danh mục
					<select id="edit-category" value={names.includes(category) ? category : ''} onChange={(e) => setCategory(e.target.value)}>
						<option value="" disabled>
							Chọn danh mục
						</option>
						{names.map((n) => (
							<option key={n}>{n}</option>
						))}
					</select>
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
			</form>
		</dialog>
	);
}
