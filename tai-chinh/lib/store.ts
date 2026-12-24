import type { Data, Entry, Kind, Targets, Tx } from './types.ts';
import { toSerial } from './time.ts';

export interface Store {
	load(): Promise<Data>;
	/** Bỏ qua giao dịch đã có sẵn (Telegram đôi khi gửi lại cùng một tin). */
	add(entries: Entry[]): Promise<Tx[]>;
	update(id: string, entry: Entry): Promise<Tx>;
	remove(id: string): Promise<Tx>;
	saveTargets(targets: Targets): Promise<void>;
}

/** Lỗi có thể hiện nguyên văn cho người dùng. */
export class UserError extends Error {
	status: number;
	constructor(message: string, status = 400) {
		super(message);
		this.status = status;
	}
}

export const notFound = () =>
	new UserError('Không tìm thấy giao dịch này, có thể nó đã bị sửa hoặc xoá trong sheet.', 404);

/** Thu chi nằm trong nhật ký cũ của bạn, trả nợ và tiết kiệm nằm trong một tab riêng cùng kiểu cột. */
export type Log = 'so' | 'quy';
export const LOG_KINDS: Record<Log, [Kind, Kind]> = { so: ['thu', 'chi'], quy: ['no', 'tk'] };
export const logOf = (kind: Kind): Log => (kind === 'thu' || kind === 'chi' ? 'so' : 'quy');

function hash(s: string): string {
	let h = 0x811c9dc5;
	for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
	return h.toString(36);
}

/**
 * ID suy ra từ nội dung dòng (giờ, số tiền, ghi chú) chứ không từ số dòng, nên vẫn trỏ đúng
 * khi bạn xoá hoặc sắp xếp lại sheet bằng tay. Đổi danh mục hay đổi thu/chi không làm đổi ID.
 */
export const baseId = (e: Pick<Entry, 'at' | 'amount' | 'note' | 'kind'>) =>
	`${logOf(e.kind) === 'quy' ? 'q.' : ''}${Math.round(toSerial(e.at) * 86400).toString(36)}-${e.amount.toString(36)}-${hash(e.note)}`;

/** Các dòng giống hệt nhau được đánh số thêm để không trùng ID. */
export function withIds<T extends Entry>(entries: T[]): (T & { id: string })[] {
	const seen = new Map<string, number>();
	return entries.map((e) => {
		const id = baseId(e);
		const n = seen.get(id) ?? 0;
		seen.set(id, n + 1);
		return { ...e, id: n ? `${id}~${n}` : id };
	});
}
