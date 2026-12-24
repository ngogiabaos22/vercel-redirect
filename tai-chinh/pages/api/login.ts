import { verifyInitData, verifyToken } from '../../lib/auth.ts';
import { allowedIds, botToken } from '../../lib/config.ts';
import { api, endSession, startSession } from '../../lib/http.ts';
import { UserError } from '../../lib/store.ts';

export default api(
	{
		POST(req, res) {
			const { initData, link } = req.body ?? {};
			const bot = botToken();
			const id = !bot ? null
				: typeof initData === 'string' ? verifyInitData(bot, initData)
				: typeof link === 'string' ? verifyToken(bot, 'login', link)
				: null;
			if (id === null) throw new UserError('Link đã hết hạn. Gõ /web cho bot để lấy link mới.', 401);
			if (!allowedIds().includes(id)) throw new UserError('Tài khoản Telegram này không có quyền xem.', 403);
			res.json({ session: startSession(res, id) });
		},
		DELETE(_req, res) {
			endSession(res);
			res.json({});
		},
	},
	{ open: true },
);
