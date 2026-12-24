import type { Ref } from 'react';
import { groupDigits, readDigits } from '../lib/money.ts';

interface Props {
	id: string;
	value: string;
	onChange(v: string): void;
	placeholder?: string;
	inputRef?: Ref<HTMLInputElement>;
}

/** Ô nhập tiền: tự chấm hàng nghìn, nút 000 để gõ 35 rồi thành 35.000. */
export function MoneyInput({ id, value, onChange, placeholder = '0', inputRef }: Props) {
	return (
		<span className="money">
			<input ref={inputRef} id={id} inputMode="numeric" autoComplete="off" placeholder={placeholder} value={value} onChange={(e) => onChange(groupDigits(e.target.value))} />
			<button type="button" aria-label="Thêm ba số 0" disabled={!readDigits(value)} onClick={() => onChange(groupDigits(`${value}000`))}>
				000
			</button>
		</span>
	);
}
