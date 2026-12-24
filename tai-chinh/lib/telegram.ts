import { botToken } from './config.ts';

export interface Button {
	text: string;
	callback_data?: string;
	url?: string;
	web_app?: { url: string };
}
export type Keyboard = Button[][];

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function tg<T = any>(method: string, body: object = {}): Promise<T> {
	const res = await fetch(`https://api.telegram.org/bot${botToken()}/${method}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	});
	const json = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
	if (!json.ok) throw new Error(`Telegram ${method}: ${json.description}`);
	return json.result;
}

const message = (text: string, keyboard?: Keyboard) => ({
	text,
	parse_mode: 'HTML',
	link_preview_options: { is_disabled: true },
	reply_markup: keyboard && { inline_keyboard: keyboard },
});

export const send = (chat: number, text: string, keyboard?: Keyboard) =>
	tg('sendMessage', { chat_id: chat, ...message(text, keyboard) });

export const edit = (chat: number, id: number, text: string, keyboard?: Keyboard) =>
	tg('editMessageText', { chat_id: chat, message_id: id, ...message(text, keyboard) }).catch((e: Error) => {
		// Bấm hai lần cùng một nút: nội dung không đổi, không phải lỗi.
		if (!e.message.includes('not modified')) throw e;
	});
