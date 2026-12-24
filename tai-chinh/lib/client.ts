import type { Data, Entry, Targets, Tx } from './types.ts';

export class ApiError extends Error {
	status: number;
	constructor(message: string, status: number) {
		super(message);
		this.status = status;
	}
}

const KEY = 'phien';
const saved = () => {
	try {
		return sessionStorage.getItem(KEY);
	} catch {
		return null;
	}
};

async function call<T>(method: string, path: string, body?: object): Promise<T> {
	const token = saved();
	let res: Response;
	try {
		res = await fetch(path, {
			method,
			headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
			body: body && JSON.stringify(body),
		});
	} catch {
		throw new ApiError('Không kết nối được, kiểm tra mạng rồi thử lại.', 0);
	}
	const json = await res.json().catch(() => ({}));
	if (!res.ok) throw new ApiError(json.error ?? 'Máy chủ đang lỗi, thử lại sau ít phút.', res.status);
	return json;
}

export const loadData = () => call<Data>('GET', '/api/data');
export const addTxs = (entries: Entry[]) => call<Tx[]>('POST', '/api/tx', { entries });
export const updateTx = (id: string, entry: Entry) => call<Tx>('PATCH', '/api/tx', { id, entry });
export const removeTx = (id: string) => call<Tx>('DELETE', '/api/tx', { id });
export const saveTargets = (targets: Targets) => call<Targets>('PUT', '/api/targets', { targets });

export async function signOut() {
	await call('DELETE', '/api/login');
	try {
		sessionStorage.removeItem(KEY);
	} catch {
		// Không có gì để xoá.
	}
}

/** Đăng nhập bằng dữ liệu Telegram gắn sau dấu # của địa chỉ, nếu có. */
export async function signIn(): Promise<void> {
	const hash = new URLSearchParams(location.hash.slice(1));
	const initData = hash.get('tgWebAppData');
	const link = hash.get('k');
	if (initData) {
		const script = document.createElement('script');
		script.src = 'https://telegram.org/js/telegram-web-app.js';
		script.onload = () => {
			const app = (window as any).Telegram?.WebApp;
			app?.ready();
			app?.expand();
			if (app?.colorScheme) document.documentElement.dataset.theme = app.colorScheme;
		};
		document.head.append(script);
	}
	if (!initData && !link) return;
	const { session } = await call<{ session: string }>('POST', '/api/login', initData ? { initData } : { link });
	// Trình duyệt thường dùng cookie HttpOnly. Chỉ Mini App (iframe) mới cần giữ token ở đây.
	if (initData) {
		try {
			sessionStorage.setItem(KEY, session);
		} catch {
			// Bị chặn lưu trữ: còn cookie.
		}
	}
	if (link) history.replaceState(null, '', location.pathname);
}
