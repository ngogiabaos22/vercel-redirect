import type { NextApiHandler, NextApiRequest, NextApiResponse } from 'next';
import { allowedIds, botToken, getStore, isDemo } from './config.ts';
import { UserError } from './store.ts';
import { signToken, verifyToken } from './auth.ts';
import { isDateTime } from './time.ts';
import type { Categories, Entry } from './types.ts';

const COOKIE = 'phien';
const SESSION_DAYS = 30;

export function startSession(res: NextApiResponse, userId: number): string {
	const token = signToken(botToken(), 'session', userId, SESSION_DAYS * 86400);
	const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
	res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`);
	return token;
}

export const endSession = (res: NextApiResponse) =>
	res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);

function isSignedIn(req: NextApiRequest): boolean {
	if (isDemo()) return true;
	// Mini App trên Telegram Web nằm trong iframe nên không có cookie, phải gửi token qua header.
	const token = req.headers.authorization?.replace(/^Bearer /, '') || req.cookies[COOKIE];
	const id = token && botToken() ? verifyToken(botToken(), 'session', token) : null;
	return id !== null && allowedIds().includes(id);
}

type Methods = Partial<Record<'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT', (req: NextApiRequest, res: NextApiResponse) => unknown>>;

export function api(methods: Methods, { open = false } = {}): NextApiHandler {
	return async (req, res) => {
		res.setHeader('Cache-Control', 'no-store');
		try {
			const run = methods[req.method as keyof Methods];
			if (!run) throw new UserError('Phương thức không hỗ trợ.', 405);
			// Chỉ nhận JSON: form ở trang lạ không gửi được kiểu này.
			if (req.method !== 'GET' && !req.headers['content-type']?.startsWith('application/json'))
				throw new UserError('Cần gửi JSON.', 415);
			if (!open && !isSignedIn(req)) throw new UserError('Bạn chưa đăng nhập hoặc phiên đã hết hạn.', 401);
			await run(req, res);
		} catch (e) {
			if (!(e instanceof UserError)) console.error(e);
			res.status(e instanceof UserError ? e.status : 500).json({ error: e instanceof UserError ? e.message : 'Có lỗi bất ngờ, thử lại sau ít phút.' });
		}
	};
}

export function readEntry(v: any, categories: Categories): Entry {
	const { at, note, amount, kind, category } = v ?? {};
	if (kind !== 'thu' && kind !== 'chi') throw new UserError('Chọn thu hoặc chi.');
	if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1e12) throw new UserError('Số tiền phải lớn hơn 0.');
	if (!isDateTime(at)) throw new UserError('Ngày không hợp lệ.');
	if (typeof note !== 'string' || note.length > 200) throw new UserError('Ghi chú dài tối đa 200 ký tự.');
	if (!categories[kind as 'thu' | 'chi'].some((c) => c.name === category)) throw new UserError('Danh mục không có trong tab Cài đặt.');
	return { at, note: note.trim(), amount, kind, category };
}

export const store = () => getStore();
