import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BudgetView } from '../components/BudgetView.tsx';
import { CategoryBars } from '../components/CategoryBars.tsx';
import { Composer } from '../components/Composer.tsx';
import { DayBars } from '../components/DayBars.tsx';
import { EditDialog } from '../components/EditDialog.tsx';
import { TxList } from '../components/TxList.tsx';
import { YearView } from '../components/YearView.tsx';
import { ApiError, addTxs, loadData, removeTx, saveBudgets, signIn, signOut, updateTx } from '../lib/client.ts';
import { byCategory, byDay, essentialShare, previousSpending, sum, within } from '../lib/stats.ts';
import { vnd } from '../lib/money.ts';
import { addMonths, monthLabel, nowVN } from '../lib/time.ts';
import type { Data, Tx } from '../lib/types.ts';

type Tab = 'thang' | 'so' | 'nam' | 'ngansach';
const TABS: [Tab, string][] = [
	['thang', 'Tháng'],
	['so', 'Giao dịch'],
	['nam', 'Năm'],
	['ngansach', 'Ngân sách'],
];
const PAGE = 100;

export default function Home() {
	const [data, setData] = useState<Data | null>(null);
	const [fatal, setFatal] = useState<ApiError | null>(null);
	const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
	const [tab, setTab] = useState<Tab>('thang');
	const [month, setMonth] = useState('');
	const [day, setDay] = useState<number | null>(null);
	const [query, setQuery] = useState('');
	const [category, setCategory] = useState('');
	const [limit, setLimit] = useState(PAGE);
	const [editing, setEditing] = useState<Tx | null>(null);

	const load = useCallback(async () => {
		try {
			setData(await loadData());
			setFatal(null);
		} catch (e) {
			setFatal(e as ApiError);
		}
	}, []);

	useEffect(() => {
		setMonth(nowVN().slice(0, 7));
		signIn()
			.catch((e: ApiError) => e)
			.then(async (failed) => {
				await load();
				// Link cũ hết hạn nhưng phiên vẫn còn thì cứ vào bình thường
				if (failed) setFatal((f) => (f ? failed : f));
			});
	}, [load]);

	// Quay lại tab thì cập nhật những khoản vừa nhắn cho bot
	useEffect(() => {
		const onShow = () => document.visibilityState === 'visible' && data && loadData().then(setData).catch(() => {});
		document.addEventListener('visibilitychange', onShow);
		return () => document.removeEventListener('visibilitychange', onShow);
	}, [data]);

	useEffect(() => {
		if (!toast) return;
		const t = setTimeout(() => setToast(null), toast.bad ? 7000 : 3000);
		return () => clearTimeout(t);
	}, [toast]);

	if (fatal && !data) return <Gate error={fatal} onRetry={load} />;
	if (!data || !month) return <p className="loading">Đang mở sổ…</p>;

	async function change(action: () => Promise<unknown>, done: string): Promise<boolean> {
		try {
			await action();
			setData(await loadData());
			setToast({ text: done });
			return true;
		} catch (e) {
			if ((e as ApiError).status === 401) {
				setData(null);
				setFatal(e as ApiError);
			} else setToast({ text: (e as Error).message, bad: true });
			return false;
		}
	}

	const now = nowVN();
	const thisMonth = now.slice(0, 7);
	const go = (m: string) => {
		setMonth(m);
		setDay(null);
		setLimit(PAGE);
	};
	const yearMode = tab === 'nam';
	const year = month.slice(0, 4);
	const txs = within(data.txs, yearMode ? year : month);
	const thu = sum(txs, 'thu');
	const chi = sum(txs, 'chi');
	const previous = previousSpending(data.txs, month, now);
	const diff = chi - previous.amount;
	const share = essentialShare(txs, data.categories);
	const latest = data.txs.reduce((m, t) => (t.at > m ? t.at : m), '').slice(0, 7);
	const categoryLines = byCategory(txs, 'chi', data.budgets);

	const newest = (list: Tx[]) => [...list].sort((a, b) => b.at.localeCompare(a.at));
	const dayTxs = day ? txs.filter((t) => Number(t.at.slice(8, 10)) === day) : txs;
	const q = query.trim().toLowerCase();
	const found = newest(q ? data.txs : txs).filter(
		(t) => (!category || t.category === category) && (!q || `${t.note} ${t.category}`.toLowerCase().includes(q)),
	);

	const composer = <Composer data={data} onAdd={(entries) => change(() => addTxs(entries), entries.length > 1 ? `Đã ghi ${entries.length} khoản` : 'Đã ghi vào sheet')} />;

	return (
		<>
			<header className="band">
				<div className="wrap">
					<nav className="tabs" aria-label="Mục">
						{TABS.map(([id, label]) => (
							<button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
								{label}
							</button>
						))}
					</nav>

					{tab !== 'ngansach' && (
						<div className="period">
							<button type="button" aria-label={yearMode ? 'Năm trước' : 'Tháng trước'} onClick={() => go(addMonths(month, yearMode ? -12 : -1))}>
								‹
							</button>
							<h1>{yearMode ? `Năm ${year}` : `Tháng ${monthLabel(month)}`}</h1>
							<button
								type="button"
								aria-label={yearMode ? 'Năm sau' : 'Tháng sau'}
								disabled={yearMode ? year >= now.slice(0, 4) : month >= thisMonth}
								onClick={() => {
									const next = addMonths(month, yearMode ? 12 : 1);
									go(next > thisMonth ? thisMonth : next);
								}}
							>
								›
							</button>
						</div>
					)}

					{(tab === 'thang' || tab === 'nam') && (
						<div className="figures">
							<div className="hero">
								<span>{thu - chi < 0 ? 'Chi vượt thu' : 'Còn lại'}</span>
								<strong>{vnd(Math.abs(thu - chi))}</strong>
							</div>
							<dl>
								<div>
									<dt>Thu</dt>
									<dd>{vnd(thu)}</dd>
								</div>
								<div>
									<dt>Chi</dt>
									<dd>{vnd(chi)}</dd>
								</div>
							</dl>
						</div>
					)}

					{(tab === 'thang' || tab === 'so') && composer}
					{tab === 'thang' && (
						<DayBars month={month} days={byDay(txs, month, 'chi')} today={now.slice(0, 10)} selected={day} onSelect={setDay} />
					)}
				</div>
			</header>

			<main className="wrap">
				{tab !== 'ngansach' && !txs.length && !(tab === 'so' && q) && (
					<section className="empty">
						<h2>{yearMode ? `Năm ${year}` : `Tháng ${monthLabel(month)}`} chưa có giao dịch nào</h2>
						{latest ? (
							<button type="button" className="primary" onClick={() => go(latest)}>
								Xem tháng {monthLabel(latest)}
							</button>
						) : (
							<p>Gõ “ăn trưa 30k” ở ô phía trên hoặc nhắn cho bot để ghi khoản đầu tiên.</p>
						)}
					</section>
				)}

				{tab === 'thang' && txs.length > 0 && (
					<div className="two">
						<section className="card">
							<h2>Chi vào đâu</h2>
							{(previous.amount > 0 || share !== null) && (
								<p className="muted">
									{previous.amount > 0 && diff !== 0 && (
										<>
											{diff > 0 ? 'Nhiều' : 'Ít'} hơn {previous.partial ? 'cùng kỳ ' : ''}tháng trước {vnd(Math.abs(diff))}.{' '}
										</>
									)}
									{share !== null && <>{Math.round(share * 100)}% là khoản cần thiết.</>}
								</p>
							)}
							{categoryLines.length ? (
								<CategoryBars
									lines={categoryLines}
									onPick={(name) => {
										setCategory(name);
										setQuery('');
										setTab('so');
									}}
								/>
							) : (
								<p className="muted">Tháng này chưa có khoản chi.</p>
							)}
						</section>
						<section className="card">
							<div className="head">
								<h2>{day ? `Ngày ${day}/${Number(month.slice(5))}` : 'Mới ghi'}</h2>
								<button
									type="button"
									className="quiet"
									onClick={() => {
										if (day) return setDay(null);
										setCategory('');
										setQuery('');
										setTab('so');
									}}
								>
									{day ? 'Bỏ chọn ngày' : 'Xem tất cả'}
								</button>
							</div>
							{dayTxs.length ? (
								<TxList txs={newest(dayTxs).slice(0, day ? undefined : 10)} onEdit={setEditing} />
							) : (
								<p className="muted">Ngày này không có giao dịch.</p>
							)}
						</section>
					</div>
				)}

				{tab === 'so' && (txs.length > 0 || q) && (
					<section className="card">
						<div className="filters">
							<input id="search" type="search" aria-label="Tìm giao dịch" placeholder="Tìm trong mọi tháng" value={query} onChange={(e) => setQuery(e.target.value)} />
							<select id="filter" aria-label="Lọc danh mục" value={category} onChange={(e) => setCategory(e.target.value)}>
								<option value="">Mọi danh mục</option>
								{[...new Set([...data.categories.chi, ...data.categories.thu].map((c) => c.name).concat(category || []))].map((n) => (
									<option key={n}>{n}</option>
								))}
							</select>
						</div>
						<p className="muted">
							{found.length} giao dịch{sum(found, 'thu') > 0 && `, thu ${vnd(sum(found, 'thu'))}`}
							{sum(found, 'chi') > 0 && `, chi ${vnd(sum(found, 'chi'))}`}
						</p>
						<TxList txs={found.slice(0, limit)} onEdit={setEditing} />
						{found.length > limit && (
							<button type="button" onClick={() => setLimit(limit + PAGE)}>
								Xem thêm {Math.min(PAGE, found.length - limit)} khoản
							</button>
						)}
					</section>
				)}

				{tab === 'nam' && (
					<YearView
						txs={data.txs}
						year={year}
						onMonth={(m) => {
							go(m > thisMonth ? thisMonth : m);
							setTab('thang');
						}}
					/>
				)}
				{tab === 'ngansach' && (
					<BudgetView data={data} month={thisMonth} onSave={(b) => change(() => saveBudgets(b), 'Đã lưu ngân sách')} />
				)}

				<footer>
					{data.skipped > 0 && <p>{data.skipped} dòng trong Sheet1 không tính vào đây vì thiếu ngày hoặc số tiền.</p>}
					<button
						type="button"
						className="quiet"
						onClick={() =>
							signOut()
								.then(() => {
									setData(null);
									setFatal(new ApiError('Đã đăng xuất.', 401));
								})
								.catch((e) => setToast({ text: e.message, bad: true }))
						}
					>
						Đăng xuất
					</button>
				</footer>
			</main>

			{editing && (
				<EditDialog
					key={editing.id}
					tx={editing}
					categories={data.categories}
					onClose={() => setEditing(null)}
					onSave={async (entry) => {
						const ok = await change(() => updateTx(editing.id, entry), 'Đã lưu');
						if (ok) setEditing(null);
						return ok;
					}}
					onDelete={async () => {
						const ok = await change(() => removeTx(editing.id), 'Đã xoá');
						if (ok) setEditing(null);
						return ok;
					}}
				/>
			)}
			{toast && (
				<div className={toast.bad ? 'toast bad' : 'toast'} role="status" popover="manual" ref={(el) => el?.showPopover?.()}>
					{toast.text}
				</div>
			)}
		</>
	);
}

function Gate({ error, onRetry }: { error: ApiError; onRetry(): void }) {
	const login = error.status === 401 || error.status === 403;
	return (
		<main className="gate">
			<h1>Sổ chi tiêu</h1>
			<p>{error.message}</p>
			{login ? (
				<p>
					Mở Telegram, nhắn <code>/web</code> cho bot của bạn rồi bấm nút bot gửi lại.
				</p>
			) : (
				<button type="button" className="primary" onClick={onRetry}>
					Thử lại
				</button>
			)}
			<p>
				<Link href="/cai-dat">Kiểm tra cài đặt</Link>
			</p>
		</main>
	);
}
