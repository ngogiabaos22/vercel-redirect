import { webhookSecret } from '../../lib/auth.ts';
import { COMMANDS } from '../../lib/bot.ts';
import { allowedIds, appUrl, botToken, getStore, isDemo, serviceAccount, sheetId } from '../../lib/config.ts';
import { api } from '../../lib/http.ts';
import { UserError } from '../../lib/store.ts';
import { tg } from '../../lib/telegram.ts';

export interface Check {
	name: string;
	ok: boolean;
	detail: string;
}

const hookUrl = () => `${appUrl()}/api/telegram`;

async function checks(): Promise<{ checks: Check[]; canConnect: boolean; bot: string }> {
	let bot = '';
	let connected = false;
	let tokenDetail = 'Thiếu biến TELEGRAM_BOT_TOKEN.';
	if (botToken()) {
		try {
			bot = (await tg('getMe')).username;
			tokenDetail = `@${bot}`;
			connected = (await tg('getWebhookInfo')).url === hookUrl();
		} catch {
			tokenDetail = 'Telegram không nhận token này, kiểm tra lại TELEGRAM_BOT_TOKEN.';
		}
	}
	let sheet = '';
	if (!sheetId()) sheet = 'Thiếu biến SHEET_ID.';
	else if (!serviceAccount()) sheet = 'GOOGLE_SERVICE_ACCOUNT đang trống hoặc không phải nội dung file JSON.';
	else {
		try {
			await getStore().load();
		} catch (e) {
			sheet = e instanceof UserError ? e.message : 'Không đọc được sheet: khoá trong GOOGLE_SERVICE_ACCOUNT có thể bị dán thiếu.';
		}
	}
	return {
		bot,
		canConnect: !!bot && !!appUrl(),
		checks: [
			{ name: 'Bot Telegram', ok: !!bot, detail: tokenDetail },
			{ name: 'Google Sheet', ok: !sheet, detail: sheet || 'Đọc được nhật ký và danh mục.' },
			{
				name: 'Kết nối bot với web',
				ok: connected,
				detail: connected ? 'Telegram đang gửi tin nhắn về app này.' : appUrl() ? 'Chưa kết nối, bấm nút bên dưới.' : 'Thiếu biến APP_URL.',
			},
			{
				name: 'Người được phép dùng',
				ok: allowedIds().length > 0,
				detail: allowedIds().length ? `${allowedIds().length} tài khoản.` : 'Nhắn /id cho bot, rồi điền số nhận được vào TELEGRAM_ALLOWED_IDS.',
			},
		],
	};
}

// Trang này mở công khai vì cần dùng trước khi đăng nhập được. Nó chỉ báo đạt hay chưa đạt,
// và nút kết nối luôn trỏ về địa chỉ chính thức của app nên người lạ bấm cũng vô hại.
export default api(
	{
		async GET(_req, res) {
			if (isDemo()) return res.json({ checks: [], canConnect: false, bot: '', demo: true });
			res.json(await checks());
		},
		async POST(_req, res) {
			if (isDemo() || !botToken() || !appUrl()) throw new UserError('Cần TELEGRAM_BOT_TOKEN và địa chỉ app trước.');
			await tg('setWebhook', {
				url: hookUrl(),
				secret_token: webhookSecret(botToken()),
				allowed_updates: ['message', 'callback_query'],
			});
			await tg('setMyCommands', { commands: COMMANDS });
			await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Sổ chi tiêu', web_app: { url: appUrl() } } });
			res.json(await checks());
		},
	},
	{ open: true },
);
