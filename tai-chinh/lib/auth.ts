import { createHmac, timingSafeEqual } from 'node:crypto';

const hmac = (key: string | Buffer, data: string) => createHmac('sha256', key).update(data).digest();

export const safeEqual = (a: string, b: string) => {
	const x = Buffer.from(a);
	const y = Buffer.from(b);
	return x.length === y.length && timingSafeEqual(x, y);
};

/** Khoá Telegram gửi kèm mỗi lần gọi webhook. Suy ra từ token bot nên không cần thêm biến môi trường. */
export const webhookSecret = (botToken: string) => hmac(botToken, 'webhook-v1').toString('hex');

type Purpose = 'login' | 'session';

export function signToken(botToken: string, purpose: Purpose, userId: number, ttlSeconds: number, now = Date.now()) {
	const body = `${userId}.${Math.floor(now / 1000) + ttlSeconds}`;
	return `${body}.${hmac(botToken, `${purpose}-v1:${body}`).toString('base64url')}`;
}

export function verifyToken(botToken: string, purpose: Purpose, token: string, now = Date.now()): number | null {
	const [id, exp, sig, ...more] = token.split('.');
	if (!id || !exp || !sig || more.length) return null;
	if (!safeEqual(sig, hmac(botToken, `${purpose}-v1:${id}.${exp}`).toString('base64url'))) return null;
	return Number(exp) * 1000 > now ? Number(id) : null;
}

/** Kiểm tra dữ liệu Telegram ký khi mở Mini App. Trả về ID người dùng. */
export function verifyInitData(botToken: string, initData: string, now = Date.now()): number | null {
	const params = new URLSearchParams(initData);
	const hash = params.get('hash');
	if (!hash) return null;
	params.delete('hash');
	const check = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
	if (!safeEqual(hash, hmac(hmac('WebAppData', botToken), check).toString('hex'))) return null;
	const age = now / 1000 - Number(params.get('auth_date'));
	if (!(age < 86400)) return null;
	try {
		const id = JSON.parse(params.get('user') ?? '').id;
		return typeof id === 'number' ? id : null;
	} catch {
		return null;
	}
}
