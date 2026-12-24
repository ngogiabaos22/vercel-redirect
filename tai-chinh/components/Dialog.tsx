import { type ReactNode, useEffect, useRef } from 'react';

export function Dialog({ title, onClose, onSubmit, children }: { title: string; onClose(): void; onSubmit(): void; children: ReactNode }) {
	const ref = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const d = ref.current!;
		if (!d.open) d.showModal();
	}, []);
	return (
		<dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-label={title}>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					onSubmit();
				}}
			>
				<h2>{title}</h2>
				{children}
			</form>
		</dialog>
	);
}
