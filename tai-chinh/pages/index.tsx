import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { EditDialog } from '../components/EditDialog.tsx';
import { EntryForm } from '../components/EntryForm.tsx';
import { MonthReport } from '../components/MonthReport.tsx';
import { type Draft, TargetView } from '../components/TargetView.tsx';
import { TxList } from '../components/TxList.tsx';
import { YearView } from '../components/YearView.tsx';
import { ApiError, addTxs, loadData, removeTx, saveTargets, signIn, signOut, updateTx } from '../lib/client.ts';
import { sum, within } from '../lib/stats.ts';
import { vnd } from '../lib/money.ts';
import { addMonths, monthLabel, nowVN } from '../lib/time.ts';
import { type Data, KINDS, KIND_NAME, type Kind, type Tx } from '../lib/types.ts';

type Tab = 'thang' | 'nhap' | 'nam' | 'muctieu';
const TABS: [Tab, string][] = [
	['thang', 'Tháng'],
	['nhap', 'Nhập liệu'],
	['nam', 'Năm'],
	['muctieu', 'Mục tiêu'],
];
const PAGE = 100;

export default function Home() {
	const [data, setData] = useState<Data | null>(null);
	const [fatal, setFatal] = useState<ApiError | null>(null);
	const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
	const [tab, setTab] = useState<Tab>('thang');
	const [month, setMonth] = useState('');
	const [query, setQuery] = useState('');
	/** "nhóm|danh mục", danh mục rỗng là cả nhóm */
	const [filter, setFilter] = useState('');
	const [limit, setLimit] = useState(PAGE);
	const [editing, setEditing] = useState<Tx | null>(null);
	const [drafts, setDrafts] = useState<Record<string, Draft>>({});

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
	const yearMode = tab === 'nam';
	const year = month.slice(0, 4);
	// Mục tiêu thì đặt trước được tới hết năm sau, còn báo cáo dừng ở tháng này
	const lastMonth = tab === 'muctieu' ? `${Number(thisMonth.slice(0, 4)) + 1}-12` : thisMonth;
	const clamp = (m: string, last: string) => (m > last ? last : m);
	const go = (m: string) => {
		setMonth(clamp(m, lastMonth));
		setLimit(PAGE);
	};
	const open = (t: Tab) => {
		setTab(t);
		if (t !== 'muctieu') setMonth(clamp(month, thisMonth));
	};
	const pick = (kind: Kind, category: string) => {
		setFilter(`${kind}|${category}`);
		setQuery('');
		open('nhap');
	};

	const latest = data.txs.reduce((m, t) => (t.at > m ? t.at : m), '').slice(0, 7);
	const period = yearMode ? year : month;
	const txs = within(data.txs, period);
	const q = query.trim().toLowerCase();
	const [kind, category] = filter ? [filter.slice(0, filter.indexOf('|')), filter.slice(filter.indexOf('|') + 1)] : ['', ''];
	const found = (q ? data.txs : txs)
		.filter((t) => (!kind || t.kind === kind) && (!category || t.category === category) && (!q || `${t.note} ${t.category}`.toLowerCase().includes(q)))
		.sort((a, b) => b.at.localeCompare(a.at));

	return (
		<div className="app">
			<header className="top">
				<nav className="wrap tabs" aria-label="Mục">
					{TABS.map(([id, label]) => (
						<button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}>
							{label}
						</button>
					))}
				</nav>
			</header>

			<main className="wrap">
				<div className="period">
					<button type="button" aria-label={yearMode ? 'Năm trước' : 'Tháng trước'} onClick={() => go(addMonths(month, yearMode ? -12 : -1))}>
						‹
					</button>
					<h1>{yearMode ? `Năm ${year}` : `Tháng ${monthLabel(month)}`}</h1>
					<button
						type="button"
						aria-label={yearMode ? 'Năm sau' : 'Tháng sau'}
						disabled={yearMode ? year >= lastMonth.slice(0, 4) : month >= lastMonth}
						onClick={() => go(addMonths(month, yearMode ? 12 : 1))}
					>
						›
					</button>
					{(tab === 'thang' || yearMode) && (
						<button type="button" className="primary add" onClick={() => open('nhap')}>
							Nhập<span> khoản mới</span>
						</button>
					)}
				</div>

				{(tab === 'thang' || yearMode) && !txs.length && (
					<p className="notice">
						{yearMode ? `Năm ${year}` : `Tháng ${monthLabel(month)}`} chưa ghi khoản nào.{' '}
						{latest && !latest.startsWith(period) && (
							<button type="button" className="link" onClick={() => go(latest)}>
								Xem {yearMode ? `năm ${latest.slice(0, 4)}` : `tháng ${monthLabel(latest)}`}
							</button>
						)}
					</p>
				)}

				{tab === 'thang' && <MonthReport data={data} month={month} now={now} onPick={pick} onTarget={() => open('muctieu')} />}

				{tab === 'nhap' && (
					<>
						<EntryForm
							data={data}
							onAdd={async (entry) => {
								const ok = await change(() => addTxs([entry]), 'Đã ghi vào sheet');
								if (ok) go(entry.at.slice(0, 7)); // ghi cho tháng khác thì mở tháng đó để thấy khoản vừa ghi
								return ok;
							}}
						/>
						<section className="card">
							<div className="filters">
								<select
									id="filter"
									aria-label="Lọc theo nhóm và danh mục"
									value={filter}
									onChange={(e) => {
										setFilter(e.target.value);
										setLimit(PAGE);
									}}
								>
									<option value="">Mọi nhóm</option>
									{KINDS.map((k) => (
										<optgroup key={k} label={KIND_NAME[k]}>
											<option value={`${k}|`}>Tất cả {KIND_NAME[k].toLowerCase()}</option>
											{[...new Set([...data.categories[k].map((c) => c.name), ...(kind === k && category ? [category] : [])])].map((n) => (
												<option key={n} value={`${k}|${n}`}>
													{n}
												</option>
											))}
										</optgroup>
									))}
								</select>
								<input id="search" type="search" aria-label="Tìm giao dịch" placeholder="Tìm trong mọi tháng" value={query} onChange={(e) => setQuery(e.target.value)} />
							</div>
							<p className="muted">
								{found.length ? `${found.length} giao dịch` : q || filter ? 'Không có giao dịch nào khớp' : 'Tháng này chưa ghi khoản nào'}
								{KINDS.filter((k) => sum(found, k) > 0).map((k) => `, ${KIND_NAME[k].toLowerCase()} ${vnd(sum(found, k))}`)}
							</p>
							<TxList txs={found.slice(0, limit)} onEdit={setEditing} />
							{found.length > limit && (
								<button type="button" onClick={() => setLimit(limit + PAGE)}>
									Xem thêm {Math.min(PAGE, found.length - limit)} khoản
								</button>
							)}
						</section>
					</>
				)}

				{yearMode && (
					<YearView
						data={data}
						year={year}
						onPick={(k, c) => {
							// Danh sách chỉ xem theo tháng, nên mở tháng gần nhất trong năm có danh mục này
							setMonth(data.txs.reduce((m, t) => (t.kind === k && t.category === c && t.at.startsWith(year) && t.at.slice(0, 7) > m ? t.at.slice(0, 7) : m), `${year}-01`));
							setFilter(`${k}|${c}`);
							setQuery('');
							setTab('nhap');
						}}
						onTarget={() => open('muctieu')}
						onMonth={(m) => {
							go(m);
							setTab('thang');
						}}
					/>
				)}

				{tab === 'muctieu' && (
					<TargetView
						key={month}
						data={data}
						month={month}
						draft={drafts[month] ?? {}}
						onDraft={(d) => setDrafts((all) => ({ ...all, [month]: d }))}
						onSave={(t) => change(() => saveTargets(t), 'Đã lưu mục tiêu')}
					/>
				)}

				<footer>
					{data.skipped > 0 && <p>{data.skipped} dòng trong sheet không tính vào đây vì thiếu ngày hoặc số tiền.</p>}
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
					data={data}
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
		</div>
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
