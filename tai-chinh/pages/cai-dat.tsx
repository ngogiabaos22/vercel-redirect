import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Check } from './api/setup.ts';

interface State {
	checks: Check[];
	canConnect: boolean;
	bot: string;
	demo?: boolean;
	error?: string;
}

export default function Setup() {
	const [state, setState] = useState<State | null>(null);
	const [busy, setBusy] = useState(false);

	async function run(method: 'GET' | 'POST') {
		setBusy(true);
		try {
			const res = await fetch('/api/setup', { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
			const json = await res.json();
			setState((s) => (res.ok ? json : { checks: [], canConnect: false, bot: '', ...s, error: json.error }));
		} catch {
			setState((s) => ({ checks: [], canConnect: false, bot: '', ...s, error: 'Không kết nối được, thử lại.' }));
		}
		setBusy(false);
	}
	useEffect(() => {
		run('GET');
	}, []);

	const ready = !!state?.checks.length && state.checks.every((c) => c.ok);
	return (
		<main className="gate">
			<h1>Cài đặt</h1>
			{!state && <p>Đang kiểm tra…</p>}
			{state?.demo && <p>Đang chạy bản xem thử với dữ liệu mẫu, không cần cài đặt.</p>}
			<ul className="checks">
				{state?.checks.map((c) => (
					<li key={c.name} className={c.ok ? 'ok' : ''}>
						<b>
							{c.name}: {c.ok ? 'xong' : 'chưa xong'}
						</b>
						<span>{c.detail}</span>
					</li>
				))}
			</ul>
			{state?.error && <p role="alert">{state.error}</p>}
			<div className="actions">
				{state?.canConnect && (
					<button type="button" className="primary" disabled={busy} onClick={() => run('POST')}>
						Kết nối bot
					</button>
				)}
				<button type="button" disabled={busy} onClick={() => run('GET')}>
					Kiểm tra lại
				</button>
			</div>
			{ready && (
				<p>
					Mọi thứ đã sẵn sàng. Mở <a href={`https://t.me/${state.bot}`}>@{state.bot}</a> và nhắn “ăn trưa 30k”.
				</p>
			)}
			<p>
				<Link href="/">Về sổ chi tiêu</Link>
			</p>
		</main>
	);
}
