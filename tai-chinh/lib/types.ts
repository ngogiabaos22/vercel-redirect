/** Bốn nhóm như trong sheet: Thu nhập, Chi phí, Trả nợ, Tiết kiệm. */
export type Kind = 'thu' | 'chi' | 'no' | 'tk';
export const KINDS: Kind[] = ['thu', 'chi', 'no', 'tk'];
export const KIND_NAME: Record<Kind, string> = { thu: 'Thu nhập', chi: 'Chi phí', no: 'Trả nợ', tk: 'Tiết kiệm' };

export interface Entry {
	/** Giờ Việt Nam, dạng YYYY-MM-DDTHH:mm:ss */
	at: string;
	note: string;
	amount: number;
	kind: Kind;
	category: string;
}

export interface Tx extends Entry {
	id: string;
}

export interface Category {
	name: string;
	/** Cột đánh dấu trong tab Cài đặt: thu nhập chính, chi cần thiết... */
	main: boolean;
}

export type Categories = Record<Kind, Category[]>;

/** Mục tiêu 12 tháng, khoá là "năm|nhóm|danh mục". */
export type Targets = Record<string, number[]>;
export const targetKey = (year: string, kind: Kind, category: string) => `${year}|${kind}|${category}`;

export interface Data {
	txs: Tx[];
	categories: Categories;
	targets: Targets;
	/** Số dòng trong nhật ký không đọc được (thiếu ngày hoặc số tiền). */
	skipped: number;
}
