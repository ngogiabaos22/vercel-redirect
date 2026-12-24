import { api, store } from '../../lib/http.ts';
import { UserError } from '../../lib/store.ts';
import type { Budgets } from '../../lib/types.ts';

export default api({
	async PUT(req, res) {
		const { categories } = await store().load();
		const budgets: Budgets = {};
		for (const { name } of categories.chi) {
			const v = req.body?.budgets?.[name] ?? 0;
			if (!Number.isSafeInteger(v) || v < 0 || v > 1e12) throw new UserError(`Ngân sách "${name}" không hợp lệ.`);
			if (v) budgets[name] = v;
		}
		await store().saveBudgets(budgets);
		res.json(budgets);
	},
});
