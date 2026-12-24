import { api, readEntry, store } from '../../lib/http.ts';
import { UserError } from '../../lib/store.ts';

const idOf = (v: unknown) => {
	if (typeof v !== 'string' || !v) throw new UserError('Thiếu mã giao dịch.');
	return v;
};

export default api({
	async POST(req, res) {
		const list = req.body?.entries;
		if (!Array.isArray(list) || !list.length || list.length > 50) throw new UserError('Mỗi lần ghi từ 1 đến 50 khoản.');
		const { categories } = await store().load();
		res.json(await store().add(list.map((e) => readEntry(e, categories))));
	},
	async PATCH(req, res) {
		const { categories } = await store().load();
		res.json(await store().update(idOf(req.body?.id), readEntry(req.body?.entry, categories)));
	},
	async DELETE(req, res) {
		res.json(await store().remove(idOf(req.body?.id)));
	},
});
