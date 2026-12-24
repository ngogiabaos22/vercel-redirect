import { KINDS, KIND_NAME, type Kind } from '../lib/types.ts';

export function KindPicker({ value, onChange }: { value: Kind; onChange(k: Kind): void }) {
	return (
		<div className="seg" role="group" aria-label="Nhóm">
			{KINDS.map((k) => (
				<button key={k} type="button" className={k} aria-pressed={value === k} onClick={() => onChange(k)}>
					{KIND_NAME[k]}
				</button>
			))}
		</div>
	);
}
