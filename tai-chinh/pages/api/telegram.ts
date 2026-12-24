import type { NextApiRequest, NextApiResponse } from 'next';
import { safeEqual, webhookSecret } from '../../lib/auth.ts';
import { handleUpdate } from '../../lib/bot.ts';
import { botToken } from '../../lib/config.ts';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
	const secret = req.headers['x-telegram-bot-api-secret-token'];
	if (req.method !== 'POST' || !botToken() || typeof secret !== 'string' || !safeEqual(secret, webhookSecret(botToken())))
		return res.status(401).end();
	await handleUpdate(req.body);
	res.status(200).end();
}
