export type Kind = 'thu' | 'chi';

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
	/** Chi: khoản cần thiết. Thu: nguồn thu chính. */
	main: boolean;
}

export interface Categories {
	thu: Category[];
	chi: Category[];
}

export type Budgets = Record<string, number>;

export interface Data {
	txs: Tx[];
	categories: Categories;
	budgets: Budgets;
	/** Số dòng trong nhật ký không đọc được (thiếu ngày hoặc số tiền). */
	skipped: number;
}
