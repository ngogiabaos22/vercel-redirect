// Mọi mốc thời gian là giờ Việt Nam (UTC+7, không đổi giờ mùa hè), lưu dạng chuỗi
// YYYY-MM-DDTHH:mm:ss để so sánh và cắt chuỗi được trực tiếp.
const VN = 7 * 3600_000;
const SHEET_EPOCH = Date.UTC(1899, 11, 30);

export const fromEpoch = (ms: number) => new Date(ms + VN).toISOString().slice(0, 19);
export const nowVN = () => fromEpoch(Date.now());

const asUTC = (at: string) => Date.parse(`${at}Z`);

export const toSerial = (at: string) => (asUTC(at) - SHEET_EPOCH) / 86400_000;
export const fromSerial = (serial: number) =>
	new Date(SHEET_EPOCH + Math.round(serial * 86400) * 1000).toISOString().slice(0, 19);

export const isDateTime = (s: unknown): s is string => {
	if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(s)) return false;
	const t = asUTC(s);
	return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 19) === s;
};

export const addDays = (at: string, days: number) =>
	new Date(asUTC(at) + days * 86400_000).toISOString().slice(0, 19);
export const addSeconds = (at: string, s: number) =>
	new Date(asUTC(at) + s * 1000).toISOString().slice(0, 19);

export const addMonths = (month: string, n: number) => {
	const [y, m] = month.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export const daysInMonth = (month: string) => {
	const [y, m] = month.split('-').map(Number);
	return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

export const monthLabel = (month: string) => `${Number(month.slice(5, 7))}/${month.slice(0, 4)}`;
export const dayLabel = (at: string) => `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)}`;
const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const weekday = (at: string) => WEEKDAYS[new Date(`${at.slice(0, 10)}T00:00:00Z`).getUTCDay()];
