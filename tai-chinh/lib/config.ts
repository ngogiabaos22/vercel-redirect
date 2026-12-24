import { type Store, UserError } from './store.ts';
import { type ServiceAccount, SheetsStore } from './sheets.ts';
import { MemoryStore } from './demo.ts';

export const isDemo = () => process.env.DEMO === '1';
export const botToken = () => process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
export const allowedIds = () => (process.env.TELEGRAM_ALLOWED_IDS ?? '').split(/[,\s]+/).filter(Boolean).map(Number);

export function serviceAccount(): ServiceAccount | null {
	try {
		const a = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT ?? '');
		return a.client_email && a.private_key ? a : null;
	} catch {
		return null;
	}
}

/** Chấp nhận cả ID lẫn nguyên đường link sheet. */
export const sheetId = () => {
	const v = process.env.SHEET_ID?.trim() ?? '';
	return v.match(/\/d\/([\w-]+)/)?.[1] ?? v;
};

/** Địa chỉ chính thức của app. Không lấy từ header Host để người lạ không trỏ bot đi nơi khác được. */
export const appUrl = () => {
	const url = process.env.APP_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL;
	return url ? `https://${url.replace(/^https?:\/\//, '').replace(/\/+$/, '')}` : '';
};

const shared = globalThis as unknown as { __store?: Store };

export function getStore(): Store {
	if (shared.__store) return shared.__store;
	if (isDemo()) return (shared.__store = new MemoryStore());
	const account = serviceAccount();
	if (!sheetId() || !account) throw new UserError('Chưa cấu hình Google Sheet. Mở trang /cai-dat để xem còn thiếu gì.', 503);
	return (shared.__store = new SheetsStore(sheetId(), account));
}
