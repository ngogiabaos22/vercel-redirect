import { allowedIds, appUrl, botToken, getStore } from './config.ts';
import { UserError, notFound } from './store.ts';
import { signToken } from './auth.ts';
import { compact, vnd } from './money.ts';
import { guessCategory, parseText } from './parse.ts';
import { dailyAllowance, lines, previousSpending, sum, targetOf, unallocated, within } from './stats.ts';
import { addMonths, dayLabel, fromEpoch, monthLabel, nowVN } from './time.ts';
import { type Keyboard, edit, esc, send, tg } from './telegram.ts';
import { type Data, KINDS, KIND_NAME, type Tx } from './types.ts';

export const COMMANDS = [
	{ command: 'homnay', description: 'Chi tiêu hôm nay' },
	{ command: 'thang', description: 'Tổng kết tháng, ví dụ /thang 11/2024' },
	{ command: 'gannhat', description: '10 giao dịch gần nhất' },
	{ command: 'web', description: 'Mở bảng quản lý trên web' },
	{ command: 'help', description: 'Cách ghi chép' },
];

const HELP = `Nhắn như nói chuyện, tôi ghi vào Google Sheet:

<code>ăn trưa 30k</code>
<code>đổ xăng 70</code> (hiểu là 70.000đ)
<code>lương 9tr4</code>
<code>+500k bán đồ cũ</code> (dấu + là khoản thu)
<code>hôm qua ăn nhậu 230k</code>
<code>15/12 tiền điện 330k</code>
<code>tiết kiệm mua nhà 1tr</code>
<code>trả nợ thẻ tín dụng 900k</code>

Nhắn nhiều dòng để ghi nhiều khoản một lượt.

/homnay  /thang  /gannhat  /web`;

const amountOf = (t: Tx) => `${t.kind === 'thu' ? '+' : '−'}${vnd(t.amount)}`;

function budgetNote(t: Tx, data: Data, now: string): string {
	const month = t.at.slice(0, 7);
	const budget = targetOf(data, 'chi', t.category, month);
	if (t.kind !== 'chi' || !budget || month !== now.slice(0, 7)) return '';
	const others = within(data.txs, month).filter((x) => x.kind === 'chi' && x.category === t.category && x.id !== t.id);
	const used = others.reduce((s, x) => s + x.amount, t.amount);
	const pct = Math.round((used / budget) * 100);
	if (used > budget) return `\n⚠️ ${esc(t.category)} đã vượt ngân sách tháng ${vnd(used - budget)}.`;
	return pct >= 80 ? `\n⚠️ ${esc(t.category)} đã dùng ${pct}% ngân sách tháng.` : '';
}

function card(t: Tx, data: Data, now: string, guessed = false): { text: string; keyboard: Keyboard } {
	const date = t.at.slice(0, 10) === now.slice(0, 10) ? '' : `\nNgày ${dayLabel(t.at)}`;
	return {
		text:
			`<b>${amountOf(t)}</b>  ${esc(t.note || 'không ghi chú')}\n${KIND_NAME[t.kind]} · ${esc(t.category)}${date}` +
			(guessed ? '\nSố không có đơn vị nên tôi hiểu là nghìn đồng.' : '') +
			budgetNote(t, data, now),
		keyboard: [
			[
				{ text: 'Đổi danh mục', callback_data: `c:${t.id}` },
				{ text: 'Đổi nhóm', callback_data: `k:${t.id}` },
				{ text: 'Xoá', callback_data: `x:${t.id}` },
			],
		],
	};
}

const webButton = (userId: number): Keyboard | undefined => {
	const url = appUrl();
	// Token nằm sau dấu # nên không bị gửi lên máy chủ hay lưu vào log.
	return url
		? [
				[{ text: 'Mở trong Telegram', web_app: { url } }],
				[{ text: 'Mở bằng trình duyệt', url: `${url}/#k=${signToken(botToken(), 'login', userId, 600)}` }],
			]
		: undefined;
};

function monthReport(data: Data, month: string, now: string): string {
	const txs = within(data.txs, month);
	if (!txs.length) {
		const latest = data.txs.reduce((m, t) => (t.at > m ? t.at : m), '');
		return `Tháng ${monthLabel(month)} chưa có giao dịch nào.${latest ? `\nTháng gần nhất có dữ liệu là ${monthLabel(latest)}.` : ''}`;
	}
	const thu = sum(txs, 'thu');
	const chi = sum(txs, 'chi');
	const prev = previousSpending(data.txs, month, now);
	const diff = chi - prev.amount;
	const no = sum(txs, 'no');
	const tk = sum(txs, 'tk');
	const daily = month === now.slice(0, 7) ? dailyAllowance(data, now) : null;
	const list = lines(data, 'chi', month)
		.filter((c) => c.actual)
		.sort((a, b) => b.actual - a.actual)
		.map((c) => `${esc(c.name)}: ${vnd(c.actual)}${c.target ? ` / ${compact(c.target)}${c.diff < 0 ? ' ⚠️' : ''}` : ''}`);
	return [
		`<b>Tháng ${monthLabel(month)}</b>`,
		`Thu ${vnd(thu)}`,
		`Chi ${vnd(chi)}`,
		...(no ? [`Trả nợ ${vnd(no)}`] : []),
		...(tk ? [`Tiết kiệm ${vnd(tk)}`] : []),
		`Chưa phân bổ <b>${vnd(unallocated(txs))}</b>`,
		...(daily === null ? [] : [daily > 0 ? `Mỗi ngày còn chi được ${vnd(daily)}` : 'Đã dùng hết ngân sách chi tháng này ⚠️']),
		...(prev.amount && diff
			? [`Chi ${diff > 0 ? 'nhiều' : 'ít'} hơn ${prev.partial ? 'cùng kỳ ' : ''}tháng trước ${vnd(Math.abs(diff))}`]
			: []),
		...(list.length ? ['', ...list] : []),
	].join('\n');
}

function monthArg(arg: string, now: string): string | null {
	if (!arg) return now.slice(0, 7);
	const m = arg.match(/^(\d{1,2})(?:[/-](\d{4}))?$/);
	if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return null;
	const month = `${m[2] ?? now.slice(0, 4)}-${m[1].padStart(2, '0')}`;
	return !m[2] && month > now.slice(0, 7) ? addMonths(month, -12) : month;
}

const listed = (t: Tx) => `${t.at.slice(8, 10)}/${t.at.slice(5, 7)}  ${amountOf(t)}  ${esc(t.note || t.category)}`;

async function onCommand(chat: number, userId: number, text: string) {
	const [cmd, ...rest] = text.split(/\s+/);
	const arg = rest.join('');
	const now = nowVN();
	switch (cmd.slice(1).split('@')[0].toLowerCase()) {
		case 'homnay': {
			const txs = within((await getStore().load()).txs, now.slice(0, 10));
			if (!txs.length) return send(chat, 'Hôm nay chưa ghi khoản nào.');
			return send(chat, [`<b>Hôm nay chi ${vnd(sum(txs, 'chi'))}</b>${(['thu', 'no', 'tk'] as const).map((k) => (sum(txs, k) ? `, ${KIND_NAME[k].toLowerCase()} ${vnd(sum(txs, k))}` : '')).join('')}`, '', ...txs.map((t) => `${amountOf(t)}  ${esc(t.note || t.category)}`)].join('\n').slice(0, 4000));
		}
		case 'thang': {
			const month = monthArg(arg, now);
			if (!month) return send(chat, 'Gõ tháng dạng <code>/thang 11</code> hoặc <code>/thang 11/2024</code>.');
			return send(chat, monthReport(await getStore().load(), month, now), webButton(userId));
		}
		case 'gannhat': {
			const txs = [...(await getStore().load()).txs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10);
			return send(chat, txs.length ? txs.map(listed).join('\n') : 'Chưa có giao dịch nào.', webButton(userId));
		}
		case 'web': {
			const kb = webButton(userId);
			return send(chat, kb ? 'Link trình duyệt dùng được trong 10 phút. Đừng chuyển tiếp cho người khác.' : 'Chưa biết địa chỉ web. Hãy đặt biến APP_URL.', kb);
		}
		default:
			return send(chat, HELP);
	}
}

async function onText(chat: number, text: string, now: string) {
	const store = getStore();
	const data = await store.load();
	const { entries, failed } = parseText(text, { now, categories: data.categories, history: data.txs });
	if (!entries.length) return send(chat, 'Tôi không thấy số tiền. Thử <code>ăn trưa 30k</code> hoặc gõ /help.');

	const saved = await store.add(entries.map(({ guessed: _, ...e }) => e));
	const after: Data = { ...data, txs: [...data.txs.filter((t) => !saved.some((s) => s.id === t.id)), ...saved] };
	if (saved.length <= 4) {
		for (const [i, t] of saved.entries()) {
			const c = card(t, after, now, entries[i].guessed);
			await send(chat, c.text, c.keyboard);
		}
	} else {
		await send(chat, [`<b>Đã ghi ${saved.length} khoản</b>`, '', ...saved.map((t) => `${listed(t)} · ${esc(t.category)}`)].join('\n').slice(0, 4000));
	}
	if (failed.length) await send(chat, `Chưa ghi vì không thấy số tiền:\n${failed.map(esc).join('\n').slice(0, 3000)}`);
}

async function onButton(chat: number, messageId: number, payload: string) {
	const [action, id, index] = payload.split(':');
	const store = getStore();
	const now = nowVN();

	if (action === 'd') {
		const t = await store.remove(id);
		return edit(chat, messageId, `Đã xoá: <s>${amountOf(t)} ${esc(t.note)}</s>`);
	}
	const data = await store.load();
	let t = data.txs.find((x) => x.id === id);
	if (!t) throw notFound();

	if (action === 'x') {
		return edit(chat, messageId, `Xoá khoản này khỏi sheet?\n<b>${amountOf(t)}</b>  ${esc(t.note)}`, [
			[{ text: 'Xoá', callback_data: `d:${id}` }, { text: 'Giữ lại', callback_data: `b:${id}` }],
		]);
	}
	if (action === 'c') {
		const buttons = data.categories[t.kind].map((c, i) => ({ text: c.name, callback_data: `s:${id}:${i}` }));
		const rows: Keyboard = [];
		while (buttons.length) rows.push(buttons.splice(0, 2));
		rows.push([{ text: 'Quay lại', callback_data: `b:${id}` }]);
		return edit(chat, messageId, card(t, data, now).text, rows);
	}
	if (action === 's') {
		const category = data.categories[t.kind][Number(index)]?.name;
		if (!category) throw new UserError('Danh mục đã thay đổi, bấm "Đổi danh mục" lại nhé.');
		t = await store.update(id, { ...t, category });
	}
	if (action === 'k' && !index) {
		return edit(chat, messageId, card(t, data, now).text, [
			KINDS.flatMap((k, i) => (k === t!.kind ? [] : [{ text: KIND_NAME[k], callback_data: `k:${id}:${i}` }])),
			[{ text: 'Quay lại', callback_data: `b:${id}` }],
		]);
	}
	if (action === 'k') {
		const kind = KINDS[Number(index)];
		if (!kind) throw new UserError('Bấm "Đổi nhóm" lại nhé.');
		t = await store.update(id, { ...t, kind, category: guessCategory(t.note, kind, data.categories, data.txs) });
	}
	const c = card(t, { ...data, txs: data.txs.map((x) => (x.id === id ? t! : x)) }, now);
	return edit(chat, messageId, c.text, c.keyboard);
}

const reason = (e: unknown) => (e instanceof UserError ? e.message : 'Có lỗi bất ngờ, thử lại sau ít phút.');

/** Không bao giờ ném lỗi ra ngoài: Telegram sẽ gửi lại tin mãi nếu webhook báo lỗi. */
export async function handleUpdate(update: any): Promise<void> {
	const query = update?.callback_query;
	const msg = update?.message;
	const from: number | undefined = (query ?? msg)?.from?.id;
	const chat = (query?.message ?? msg)?.chat;
	if (!from || chat?.type !== 'private') return;

	try {
		if (!allowedIds().includes(from)) {
			if (query) await tg('answerCallbackQuery', { callback_query_id: query.id });
			else await send(chat.id, `Bot này là sổ chi tiêu riêng.\nID Telegram của bạn: <code>${from}</code>\nNếu đây là bot của bạn, thêm số này vào biến <code>TELEGRAM_ALLOWED_IDS</code> rồi deploy lại.`);
			return;
		}
		if (query) {
			try {
				await onButton(chat.id, query.message.message_id, String(query.data ?? ''));
				await tg('answerCallbackQuery', { callback_query_id: query.id });
			} catch (e) {
				if (!(e instanceof UserError)) console.error(e);
				await tg('answerCallbackQuery', { callback_query_id: query.id, text: reason(e).slice(0, 190), show_alert: true });
			}
			return;
		}
		const text = String(msg.text ?? '').trim();
		if (text.startsWith('/id')) await send(chat.id, `ID của bạn: <code>${from}</code>`);
		else if (text.startsWith('/')) await onCommand(chat.id, from, text);
		else if (text) await onText(chat.id, text, fromEpoch(msg.date * 1000));
		else await send(chat.id, 'Tôi chỉ đọc được tin nhắn chữ. Gõ /help để xem cách ghi.');
	} catch (e) {
		if (!(e instanceof UserError)) console.error(e);
		await send(chat.id, `Chưa xong: ${esc(reason(e))}`).catch(console.error);
	}
}
