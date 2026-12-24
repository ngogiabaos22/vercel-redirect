import { api, readTargets, store } from '../../lib/http.ts';

export default api({
	async PUT(req, res) {
		const targets = readTargets(req.body?.targets);
		await store().saveTargets(targets);
		res.json(targets);
	},
});
