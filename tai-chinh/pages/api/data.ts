import { api, store } from '../../lib/http.ts';

export default api({
	async GET(_req, res) {
		res.json(await store().load());
	},
});
