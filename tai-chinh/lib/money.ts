export const vnd = (n: number) => {
	const s = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.');
	return `${n < 0 ? '−' : ''}${s}đ`;
};

/** Dạng gọn cho trục biểu đồ và chỗ hẹp: 35k, 1,2tr, 2tỷ */
export const compact = (n: number) => {
	const a = Math.abs(n);
	const f = (x: number) => (Math.round(x * 10) / 10).toString().replace('.', ',');
	const s =
		a >= 999_950_000 ? `${f(a / 1e9)}tỷ` : a >= 999_500 ? `${f(a / 1e6)}tr` : a >= 1000 ? `${Math.round(a / 1000)}k` : `${a}`;
	return n < 0 ? `−${s}` : s;
};

/** Chèn dấu chấm khi đang gõ: "1200000" thành "1.200.000". */
export const groupDigits = (s: string) =>
	s.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13).replace(/\B(?=(\d{3})+$)/g, '.');
export const readDigits = (s: string) => Number(s.replace(/\D/g, ''));
export const moneyText = (n: number) => (n ? groupDigits(String(n)) : '');

/** Số trong bảng, đơn vị đã rõ nên không kèm đ. */
export const plainMoney = (n: number) => vnd(n).slice(0, -1);
