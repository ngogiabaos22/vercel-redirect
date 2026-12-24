import { useState } from 'react';
import type { Data, Entry } from '../lib/types.ts';
import { parseText } from '../lib/parse.ts';
import { vnd } from '../lib/money.ts';
import { dayLabel, nowVN } from '../lib/time.ts';

interface Props {
	data: Data;
	onAdd(entries: Entry[]): Promise<boolean>;
}

/** Ô ghi nhanh: cùng cách hiểu với bot, và cho xem trước sẽ ghi gì. */
export function Composer({ data, onAdd }: Props) {
	const [text, setText] = useState('');
	const [busy, setBusy] = useState(false);
	const now = nowVN();
	const { entries, failed } = parseText(text, { now, categories: data.categories, history: data.txs });

	async function submit() {
		if (!entries.length || busy) return;
		setBusy(true);
		const ok = await onAdd(entries.map(({ guessed: _, ...e }) => e));
		if (ok) setText(failed.join('\n'));
		setBusy(false);
	}

	return (
		<form
			className="composer"
			onSubmit={(e) => {
				e.preventDefault();
				submit();
			}}
		>
			<div className="composer-box">
				<textarea
					id="quick"
					aria-label="Ghi nhanh khoản thu chi"
					placeholder="ăn trưa 30k"
					rows={Math.min(6, text.split('\n').length)}
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
							e.preventDefault();
							submit();
						}
					}}
				/>
				<button type="submit" disabled={!entries.length || busy}>
					{busy ? 'Đang ghi' : 'Ghi'}
				</button>
			</div>
			<div className="preview" aria-live="polite">
				{!text.trim() && <span>Gõ như nhắn cho bot. Dấu + là khoản thu, Shift+Enter để ghi nhiều dòng.</span>}
				{entries.map((e, i) => (
					<span key={i}>
						<b>
							{e.kind === 'thu' ? 'Thu' : 'Chi'} {vnd(e.amount)}
						</b>{' '}
						vào {e.category}
						{e.at.slice(0, 10) !== now.slice(0, 10) && `, ngày ${dayLabel(e.at)}`}
					</span>
				))}
				{failed.map((f, i) => (
					<span key={`f${i}`}>Chưa thấy số tiền trong “{f}”</span>
				))}
			</div>
		</form>
	);
}
