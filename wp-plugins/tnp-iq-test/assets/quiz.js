/* TNP IQ Test – giao diện làm bài */
(function () {
	'use strict';

	function esc(s) {
		return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}
	function fmt(sec) {
		sec = Math.max(0, Math.round(sec));
		return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2);
	}
	// Bài đang làm chỉ nằm trong bộ nhớ trang: tải lại (F5) là bắt đầu lại từ đầu.
	// Xoá dữ liệu "bài đang làm" mà các bản trước (1.1–1.2) từng lưu trong trình duyệt.
	try {
		Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('tnp_iq_state') === 0) { sessionStorage.removeItem(k); } });
	} catch (e) { /* bỏ qua */ }

	function Quiz(root) {
		this.root = root;
		this.cfg = JSON.parse(root.getAttribute('data-config') || '{}');
		this.st = null;
		this.timer = null;
		this.start();
	}

	// Khung cuộn chứa bài test: cửa sổ bật lên (nếu mở từ nút) hoặc cả trang.
	Quiz.prototype.scroller = function () {
		return this.root.closest ? this.root.closest('.tnp-modal-body') : null;
	};

	Quiz.prototype.html = function (h) {
		this.root.innerHTML = h;
		var sc = this.scroller();
		if (sc) { sc.classList.toggle('tnp-has-big', h.indexOf('tnp-big') !== -1); sc.scrollTop = 0; return; }
		var top = this.root.getBoundingClientRect().top;
		if (top < 0) { window.scrollBy(0, top - 90); }
	};

	/* ---------- Tải đề: vào thẳng bài làm, không có màn hình giới thiệu ---------- */
	Quiz.prototype.start = function () {
		var self = this, c = this.cfg, q = [];
		if (c.test) { q.push('test=' + encodeURIComponent(c.test)); }
		if (c.count !== null && c.count !== undefined) { q.push('count=' + encodeURIComponent(c.count)); }
		if (c.time !== null && c.time !== undefined) { q.push('time=' + encodeURIComponent(c.time)); }
		this.st = null;
		this.html('<div class="tnp-card tnp-msg"><div class="tnp-spin" aria-hidden="true"></div><p>Đang tải đề…</p></div>');
		fetch(c.api + '/start' + (q.length ? '?' + q.join('&') : ''), { credentials: 'same-origin' })
			.then(function (r) { return r.json().then(function (d) { if (!r.ok) { throw d; } return d; }); })
			.then(function (d) {
				self.st = {
					api: c.api, test: c.test || '', token: d.token, questions: d.questions, limit: d.timeLimit,
					kind: d.kind || 'iq', needsAge: d.needsAge !== false, showTimer: d.showTimer !== false,
					task: d.task || null, unlocked: false,
					layout: d.layout === 'list' ? 'list' : 'step', multi: !!d.multi, full: !!d.full, flags: {},
					answers: {}, index: 0, startedAt: Date.now(), finishedAt: null, stage: 'quiz',
					qt: {}, qEnter: Date.now(), ev: {}, dotsOpen: false
				};
				self.preload();
				self.continue();
			})
			.catch(function (e) { self.error(e && e.message ? e.message : 'Không tải được đề. Vui lòng thử lại.'); });
	};

	Quiz.prototype.preload = function () {
		this.st.questions.forEach(function (q) {
			q.cells.concat([q.image]).concat(q.options.map(function (o) { return o.img; })).forEach(function (u) {
				if (u) { var i = new Image(); i.src = u; }
			});
		});
	};

	Quiz.prototype.continue = function () {
		if (this.st.stage === 'age' || this.timeUp(this.st)) { this.finishQuestions(this.timeUp(this.st) && !this.st.finishedAt); }
		else { this.renderQuestion(); }
	};

	/* ---------- Đồng hồ (đếm xuôi) ---------- */
	Quiz.prototype.elapsed = function (st) {
		st = st || this.st;
		return (Date.now() - st.startedAt) / 1000;
	};
	// Chỉ hết giờ khi bài có đặt thời gian tối đa.
	Quiz.prototype.timeUp = function (st) {
		st = st || this.st;
		return !!st.limit && this.elapsed(st) >= st.limit;
	};

	Quiz.prototype.tick = function () {
		var self = this;
		clearInterval(this.timer);
		var el = this.root.querySelector('.tnp-timer');
		var update = function () {
			var used = self.elapsed();
			if (el) {
				el.textContent = '⏱ ' + fmt(used);
				el.classList.toggle('is-low', !!self.st.limit && self.st.limit - used <= 60);
			}
			if (self.timeUp()) { clearInterval(self.timer); self.finishQuestions(true); }
		};
		update();
		this.timer = setInterval(update, 1000);
	};

	/* ---------- Câu hỏi ---------- */

	// Đáp án đã chọn của một câu: chuỗi (chọn một) hoặc mảng (chọn nhiều).
	function picked(st, q) { return st.answers[q.id]; }
	function isPicked(st, q, key) {
		var a = picked(st, q);
		return st.multi ? !!a && a.indexOf(key) !== -1 : a === key;
	}
	function isAnswered(st, q) {
		var a = picked(st, q);
		return st.multi ? !!a && a.length > 0 : !!a;
	}
	function answeredCount(st) {
		return st.questions.filter(function (q) { return isAnswered(st, q); }).length;
	}
	// Chọn / bỏ chọn một đáp án; trả về true nếu là câu chọn một và vừa chọn.
	function pick(st, q, key) {
		if (!st.multi) { st.answers[q.id] = key; return true; }
		var a = (st.answers[q.id] || []).slice(), i = a.indexOf(key);
		if (i === -1) { a.push(key); } else { a.splice(i, 1); }
		st.answers[q.id] = a;
		return false;
	}

	// Phần đề (đoạn văn, lưới cũ, ảnh) của một câu.
	function bodyHtml(q) {
		var body = '';
		if (q.body) {
			body += '<div class="tnp-qbody">' + esc(q.body).replace(/\n/g, '<br>') + '</div>';
		}
		if (q.type === 'grid') { // câu dạng lưới từ bản cũ
			body += '<div class="tnp-grid" style="--cols:' + q.grid + '">';
			q.cells.forEach(function (u) { body += '<div class="tnp-cell"><img src="' + esc(u) + '" alt=""></div>'; });
			body += '<div class="tnp-cell tnp-missing">?</div></div>';
		}
		if (q.image) {
			body += '<div class="tnp-qimg' + (q.type === 'image' ? ' is-main' : '') + '"><img src="' + esc(q.image) + '" alt=""></div>';
		}
		return body;
	}

	// Holland, DISC: thẻ màu và biểu tượng theo nhóm trong dải câu / từng câu (cách hoạt động giữ như cũ).
	var HOL = {
		R: ['🔧', 'Kỹ thuật'], I: ['🔬', 'Nghiên cứu'], A: ['🎨', 'Nghệ thuật'],
		S: ['🤝', 'Xã hội'], E: ['🚀', 'Quản lý'], C: ['📋', 'Nghiệp vụ']
	};
	function holOptsHtml(st, q) {
		var role = st.multi ? 'checkbox' : 'radio';
		var h = '<div class="tnp-opts is-list is-hol' + (st.multi ? ' is-multi' : '') + '" role="' + (st.multi ? 'group' : 'radiogroup') + '" aria-label="' + (st.multi ? 'Chọn một hoặc nhiều đáp án' : 'Chọn đáp án') + '">';
		q.options.forEach(function (o, i) {
			var GR = st.kind === 'disc' ? DISC_G : HOL, pre = st.kind === 'disc' ? ' gd-' : ' g-';
			var sel = isPicked(st, q, o.key), g = GR[o.g] ? o.g : '', label = 'ABCDEFGH'.charAt(i);
			h += '<button type="button" class="tnp-opt tnp-hopt' + (g ? pre + g : '') + (sel ? ' is-selected' : '') + '" data-q="' + esc(q.id) + '" data-key="' + esc(o.key) + '" role="' + role + '" aria-checked="' + sel + '">' +
				'<span class="tnp-hico" aria-hidden="true">' + (g ? GR[g][0] : label) + '</span>' +
				'<span class="tnp-htext">' + esc(o.text || '') + '</span>' +
				'<span class="tnp-hchk" aria-hidden="true"></span>' +
			'</button>';
		});
		return h + '</div>' + (st.multi ? '<p class="tnp-multi-hint">Có thể chọn nhiều đáp án.</p>' : '');
	}

	// Các đáp án của một câu. Có ảnh → lưới thẻ (2–4 cột tuỳ số đáp án); chỉ có chữ → danh sách.
	function optsHtml(st, q) {
		var nOpt = q.options.length;
		var hasImg = q.options.some(function (o) { return o.img; });
		if ((st.kind === 'holland' || st.kind === 'disc') && !hasImg) { return holOptsHtml(st, q); }
		var shortText = q.options.every(function (o) { return (o.text || '').length <= 28; });
		var cols = nOpt <= 4 ? nOpt : (nOpt <= 6 ? 3 : 4);
		var layout = hasImg ? 'is-cards' : (shortText && nOpt > 2 && st.layout !== 'list' ? 'is-list is-2col' : 'is-list');
		var role = st.multi ? 'checkbox' : 'radio';
		var h = '<div class="tnp-opts ' + layout + (st.multi ? ' is-multi' : '') + '" style="--cols:' + cols + '" role="' + (st.multi ? 'group' : 'radiogroup') + '" aria-label="' + (st.multi ? 'Chọn một hoặc nhiều đáp án' : 'Chọn đáp án') + '">';
		q.options.forEach(function (o, i) {
			var sel = isPicked(st, q, o.key);
			var label = 'ABCDEFGH'.charAt(i); // nhãn theo vị trí hiển thị (đáp án có thể đã được xáo trộn)
			h += '<button type="button" class="tnp-opt' + (sel ? ' is-selected' : '') + '" data-q="' + esc(q.id) + '" data-key="' + esc(o.key) + '" role="' + role + '" aria-checked="' + sel + '">' +
				'<span class="tnp-opt-key">' + label + '</span>' +
				(o.img ? '<span class="tnp-opt-img"><img src="' + esc(o.img) + '" alt="Đáp án ' + label + '"></span>' : '') +
				(o.text ? '<span class="tnp-opt-text" data-l="' + label + '">' + esc(o.text) + '</span>' : '') +
			'</button>';
		});
		return h + '</div>' + (st.multi ? '<p class="tnp-multi-hint">Có thể chọn nhiều đáp án.</p>' : '');
	}

	// Cập nhật trạng thái chọn của các nút đáp án trong một câu (không vẽ lại cả trang).
	function syncOpts(scope, st, q) {
		scope.querySelectorAll('.tnp-opt[data-q="' + q.id + '"]').forEach(function (x) {
			var on = isPicked(st, q, x.getAttribute('data-key'));
			x.classList.toggle('is-selected', on);
			x.setAttribute('aria-checked', on);
		});
	}

	function topHtml(st, label) {
		return '<div class="tnp-top">' +
				'<span class="tnp-count">' + label + '</span>' +
				(st.showTimer ? '<span class="tnp-timer" title="Thời gian đã làm"></span>' : '') +
			'</div>' +
			'<div class="tnp-bar"><span style="width:' + Math.round(answeredCount(st) / st.questions.length * 100) + '%"></span></div>';
	}

	Quiz.prototype.renderQuestion = function () {
		if (this.st.layout === 'list') { this.renderList(); return; }
		if (this.st.kind === 'disc') { this.renderHol(); return; }
		if (this.st.kind === 'eq' && !this.st.multi && eqScaleOk(this.st.questions[this.st.index])) { this.renderEqScale(); return; }
		if (this.st.kind === 'mbti' && !this.st.multi) { if (q2(this.st)) { this.renderScale(); } else { this.renderBig(); } return; }
		var self = this, st = this.st, q = st.questions[st.index], n = st.questions.length;

		var dots = '<div class="tnp-dots" aria-label="Chuyển câu">';
		st.questions.forEach(function (qq, i) {
			dots += '<button type="button" class="tnp-dot' + (i === st.index ? ' is-current' : '') + (isAnswered(st, qq) ? ' is-done' : '') + '" data-go="' + i + '" aria-label="Câu ' + (i + 1) + '">' + (i + 1) + '</button>';
		});
		dots += '</div>';

		var last = st.index === n - 1;
		this.html(
			'<div class="tnp-card tnp-quiz">' +
				topHtml(st, 'Câu <b>' + (st.index + 1) + '</b>/' + n + ' · Đã trả lời ' + answeredCount(st)) +
				'<h3 class="tnp-qtitle"><span>' + (st.index + 1) + '.</span> ' + esc(q.prompt) + '</h3>' +
				bodyHtml(q) + optsHtml(st, q) + dots +
				'<div class="tnp-nav">' +
					'<button type="button" class="tnp-btn tnp-btn-ghost" data-act="prev"' + (st.index === 0 ? ' disabled' : '') + '>← Câu trước</button>' +
					(last
						? '<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>'
						: '<button type="button" class="tnp-btn" data-act="next">Câu tiếp →</button>') +
				'</div>' +
			'</div>'
		);
		// Trên điện thoại dãy số câu cuộn ngang: đưa câu hiện tại vào giữa.
		var dotsEl = this.root.querySelector('.tnp-dots'), cur = this.root.querySelector('.tnp-dot.is-current');
		if (dotsEl && cur && dotsEl.scrollWidth > dotsEl.clientWidth) {
			dotsEl.scrollLeft = cur.offsetLeft - dotsEl.offsetLeft - dotsEl.clientWidth / 2 + cur.offsetWidth / 2;
		}
		this.root.querySelectorAll('.tnp-opt').forEach(function (b) {
			b.onclick = function () {
				var single = pick(st, q, b.getAttribute('data-key'));
				self.track();
				if (!single) { // chọn nhiều: chỉ đổi trạng thái, không tự chuyển câu
					syncOpts(self.root, st, q);
					self.root.querySelector('.tnp-dot.is-current').classList.toggle('is-done', isAnswered(st, q));
					self.root.querySelector('.tnp-count').innerHTML = 'Câu <b>' + (st.index + 1) + '</b>/' + n + ' · Đã trả lời ' + answeredCount(st);
					return;
				}
				syncOpts(self.root, st, q);
				if (!last) { setTimeout(function () { if (self.st.index === st.questions.indexOf(q)) { self.go(st.index + 1); } }, 350); }
				else { self.renderQuestion(); }
			};
		});
		this.root.querySelectorAll('[data-go]').forEach(function (b) {
			b.onclick = function () { self.go(+b.getAttribute('data-go')); };
		});
		var on = function (act, fn) { var b = self.root.querySelector('[data-act="' + act + '"]'); if (b) { b.onclick = fn; } };
		on('prev', function () { self.go(st.index - 1); });
		on('next', function () { self.go(st.index + 1); });
		on('finish', function () { self.confirmFinish(); });
		this.tick();
		this.fit(true);
	};

	/* ---------- Số liệu cho trang Kết quả (admin): thời gian từng câu, các mốc làm bài ---------- */
	// Cộng thời gian đang xem câu hiện tại (chỉ chế độ từng câu; dải câu không đo được từng câu).
	Quiz.prototype.lap = function () {
		var st = this.st, now = Date.now();
		if (!st || st.layout === 'list') { return; }
		var q = st.questions[st.index];
		if (q) { st.qt[q.id] = Math.round(((st.qt[q.id] || 0) + (now - st.qEnter) / 1000) * 10) / 10; }
		st.qEnter = now;
	};
	// Mốc: trả lời câu đầu tiên (q1), được nửa bài (half), bấm nộp (submit). Mỗi mốc gửi một lần.
	Quiz.prototype.event = function (stage) {
		var st = this.st;
		if (!st || st.ev[stage]) { return; }
		st.ev[stage] = 1;
		try {
			fetch(this.cfg.api + '/event', {
				method: 'POST', credentials: 'same-origin', keepalive: true,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ token: st.token, stage: stage })
			}).catch(function () {});
		} catch (e) { /* bỏ qua */ }
	};
	Quiz.prototype.track = function () {
		var st = this.st, done = answeredCount(st);
		if (done >= 1) { this.event('q1'); }
		if (done >= Math.ceil(st.questions.length / 2)) { this.event('half'); }
	};

	/* ---------- Giao diện MBTI: lấp đầy khung, câu hỏi ở giữa, đáp án thẻ lớn, nút dính đáy ---------- */
	Quiz.prototype.renderBig = function () {
		var self = this, st = this.st, q = st.questions[st.index], n = st.questions.length, last = st.index === n - 1;
		var opts = '<div class="tnp-bopts" role="radiogroup" aria-label="Chọn đáp án">';
		q.options.forEach(function (o, i) {
			var sel = isPicked(st, q, o.key), label = 'ABCDEFGH'.charAt(i);
			opts += '<button type="button" class="tnp-bopt' + (sel ? ' is-selected' : '') + '" data-key="' + esc(o.key) + '" role="radio" aria-checked="' + sel + '">' +
				'<span class="tnp-bradio" aria-hidden="true"></span>' +
				(o.img ? '<span class="tnp-opt-img"><img src="' + esc(o.img) + '" alt=""></span>' : '') +
				'<span class="tnp-btext">' + esc(o.text || '') + '</span>' +
				'<span class="tnp-bkey">' + label + '</span>' +
			'</button>';
		});
		opts += '</div>';
		var dots = '';
		st.questions.forEach(function (qq, i) {
			dots += '<button type="button" class="tnp-dot' + (i === st.index ? ' is-current' : '') + (isAnswered(st, qq) ? ' is-done' : '') + '" data-go="' + i + '" aria-label="Câu ' + (i + 1) + '">' + (i + 1) + '</button>';
		});
		var keys = q.options.length > 1 ? 'A / ' + 'ABCDEFGH'.charAt(q.options.length - 1) : 'A';
		this.html(
			'<div class="tnp-card tnp-quiz tnp-big">' +
				'<div class="tnp-btop"><span class="tnp-count">Câu <b>' + (st.index + 1) + '</b> / ' + n + '</span>' +
					'<span class="tnp-bdone">Đã trả lời <b>' + answeredCount(st) + '</b></span>' +
					(st.showTimer ? '<span class="tnp-timer" title="Thời gian đã làm"></span>' : '') + '</div>' +
				'<div class="tnp-bar"><span style="width:' + Math.round(answeredCount(st) / n * 100) + '%"></span></div>' +
				'<div class="tnp-bmain">' +
					'<span class="tnp-bhint">Chọn điều gần với bạn nhất</span>' +
					'<h3 class="tnp-btitle">' + esc(q.prompt) + '</h3>' +
					bodyHtml(q) + opts +
				'</div>' +
				'<div class="tnp-bdots"' + (st.dotsOpen ? '' : ' hidden') + '><div class="tnp-dots">' + dots + '</div></div>' +
				'<div class="tnp-nav tnp-bnav">' +
					'<button type="button" class="tnp-btn tnp-btn-ghost" data-act="prev"' + (st.index === 0 ? ' disabled' : '') + '>← Câu trước</button>' +
					'<button type="button" class="tnp-blist" data-act="list" aria-expanded="' + st.dotsOpen + '">Danh sách ' + n + ' câu</button>' +
					(last ? '<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>'
						: '<button type="button" class="tnp-btn" data-act="next">Câu tiếp →</button>') +
				'</div>' +
			'</div>'
		);
		this.root.querySelectorAll('.tnp-bopt').forEach(function (b) {
			b.onclick = function () { self.pickBig(b.getAttribute('data-key')); };
		});
		this.root.querySelectorAll('[data-go]').forEach(function (b) {
			b.onclick = function () { self.go(+b.getAttribute('data-go')); };
		});
		var on = function (act, fn) { var b = self.root.querySelector('[data-act="' + act + '"]'); if (b) { b.onclick = fn; } };
		on('prev', function () { self.go(st.index - 1); });
		on('next', function () { self.go(st.index + 1); });
		on('finish', function () { self.confirmFinish(); });
		on('list', function () {
			st.dotsOpen = !st.dotsOpen;
			var p = self.root.querySelector('.tnp-bdots');
			p.hidden = !st.dotsOpen;
			this.setAttribute('aria-expanded', st.dotsOpen);
			var cur = p.querySelector('.tnp-dot.is-current');
			if (st.dotsOpen && cur && cur.scrollIntoView) { cur.scrollIntoView({ block: 'nearest' }); }
		});
		this.bindKeys();
		this.tick();
	};

	Quiz.prototype.pickBig = function (key) {
		var self = this, st = this.st, q = st.questions[st.index], last = st.index === st.questions.length - 1;
		pick(st, q, key);
		this.track();
		this.root.querySelectorAll('.tnp-bopt').forEach(function (x) {
			var on = x.getAttribute('data-key') === key;
			x.classList.toggle('is-selected', on);
			x.setAttribute('aria-checked', on);
		});
		if (!last) { setTimeout(function () { if (self.st === st && st.stage === 'quiz' && st.questions[st.index] === q) { self.go(st.index + 1); } }, 350); }
		else { this.renderQuestion(); }
	};

	/* ---------- DISC (đề xuất A): mỗi màn một câu, thẻ màu theo phong cách D / I / S / C ---------- */
	var DISC_G = { D: ['🎯', 'Quyết đoán'], I: ['✨', 'Ảnh hưởng'], S: ['🤝', 'Kiên định'], C: ['📐', 'Tuân thủ'] };
	function holHint(st, q) {
		if (!st.multi) { return 'Chọn điều <b>giống bạn nhất</b> · tự sang câu sau'; }
		var a = picked(st, q) || [];
		return 'Chọn <b>tất cả</b> điều đúng với bạn' + (a.length ? ' · đã chọn ' + a.length : '');
	}
	function holProgress(st) {
		var n = st.questions.length;
		if (n > 40) { return '<div class="tnp-bar"><span style="width:' + Math.round(answeredCount(st) / n * 100) + '%"></span></div>'; }
		var h = '<div class="tnp-hseg" aria-label="Chuyển câu">';
		st.questions.forEach(function (qq, i) {
			h += '<button type="button" class="' + (i === st.index ? 'is-cur' : (isAnswered(st, qq) ? 'is-done' : '')) + '" data-go="' + i + '" aria-label="Câu ' + (i + 1) + '"></button>';
		});
		return h + '</div>';
	}

	Quiz.prototype.renderHol = function () {
		var self = this, st = this.st, q = st.questions[st.index], n = st.questions.length, last = st.index === n - 1;
		var GR = DISC_G, pre = ' gd-';
		var opts = '<div class="tnp-hopts' + (st.multi ? '' : ' is-single') + '" role="' + (st.multi ? 'group' : 'radiogroup') + '" aria-label="Chọn đáp án">';
		q.options.forEach(function (o, i) {
			var sel = isPicked(st, q, o.key), g = GR[o.g] ? o.g : '', label = 'ABCDEFGH'.charAt(i);
			opts += '<button type="button" class="tnp-hopt' + (g ? pre + g : '') + (sel ? ' is-selected' : '') + '" data-key="' + esc(o.key) + '" role="' + (st.multi ? 'checkbox' : 'radio') + '" aria-checked="' + sel + '">' +
				'<span class="tnp-hico" aria-hidden="true">' + (g ? GR[g][0] : label) + '</span>' +
				(o.img ? '<span class="tnp-opt-img"><img src="' + esc(o.img) + '" alt=""></span>' : '') +
				'<span class="tnp-htext">' + esc(o.text || '') + '</span>' +
				'<span class="tnp-hchk" aria-hidden="true"></span>' +
			'</button>';
		});
		opts += '</div>';
		this.html(
			'<div class="tnp-card tnp-quiz tnp-big tnp-hol">' +
				'<div class="tnp-btop"><span class="tnp-count">Câu <b>' + (st.index + 1) + '</b> / ' + n + '</span>' +
					(st.showTimer ? '<span class="tnp-timer" title="Thời gian đã làm"></span>' : '') + '</div>' +
				holProgress(st) +
				'<div class="tnp-bmain">' +
					'<div><h3 class="tnp-btitle">' + esc(q.prompt) + '</h3>' +
					'<p class="tnp-hhint">' + holHint(st, q) + '</p></div>' +
					bodyHtml(q) + opts +
				'</div>' +
				'<div class="tnp-nav tnp-bnav">' +
					'<button type="button" class="tnp-btn tnp-btn-ghost" data-act="prev"' + (st.index === 0 ? ' disabled' : '') + '>← Trước</button>' +
					(last ? '<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>'
						: '<button type="button" class="tnp-btn" data-act="next">Câu tiếp →</button>') +
				'</div>' +
			'</div>'
		);
		this.root.querySelectorAll('.tnp-hopt').forEach(function (b) {
			b.onclick = function () { self.pickHol(b.getAttribute('data-key')); };
		});
		this.root.querySelectorAll('[data-go]').forEach(function (b) {
			b.onclick = function () { self.go(+b.getAttribute('data-go')); };
		});
		var on = function (act, fn) { var b = self.root.querySelector('[data-act="' + act + '"]'); if (b) { b.onclick = fn; } };
		on('prev', function () { self.go(st.index - 1); });
		on('next', function () { self.go(st.index + 1); });
		on('finish', function () { self.confirmFinish(); });
		this.bindKeys();
		this.tick();
	};

	Quiz.prototype.pickHol = function (key) {
		var self = this, st = this.st, q = st.questions[st.index], last = st.index === st.questions.length - 1;
		var single = pick(st, q, key);
		this.track();
		this.root.querySelectorAll('.tnp-hopt').forEach(function (x) {
			var on = isPicked(st, q, x.getAttribute('data-key'));
			x.classList.toggle('is-selected', on);
			x.setAttribute('aria-checked', on);
		});
		var hint = this.root.querySelector('.tnp-hhint');
		if (hint) { hint.innerHTML = holHint(st, q); }
		if (single && !last) { setTimeout(function () { if (self.st === st && st.stage === 'quiz' && st.questions[st.index] === q) { self.go(st.index + 1); } }, 350); }
	};

	/* ---------- EQ (đề xuất B): câu 5 mức đồng ý hiện thành thang 5 vòng tròn ----------
	 * Chỉ dạng từng câu, câu có đúng 5 đáp án chữ. Giá trị gửi lên vẫn là khoá đáp án như cũ. */
	function eqScaleOk(q) { return !!q && q.options.length === 5 && !q.options.some(function (o) { return o.img; }); }
	// Thứ tự thang theo khoá gốc A→E (không theo thứ tự đã xáo trộn).
	function eqOrder(q) { return q.options.slice().sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0); }); }
	function eqChosen(q, cur) {
		var o = q.options.filter(function (x) { return x.key === cur; })[0];
		return o ? 'Bạn chọn: ' + esc(o.text || '') : '';
	}

	Quiz.prototype.renderEqScale = function () {
		var self = this, st = this.st, q = st.questions[st.index], n = st.questions.length, last = st.index === n - 1;
		var cur = picked(st, q), ord = eqOrder(q);
		var dots = '';
		st.questions.forEach(function (qq, i) {
			dots += '<button type="button" class="tnp-dot' + (i === st.index ? ' is-current' : '') + (isAnswered(st, qq) ? ' is-done' : '') + '" data-go="' + i + '" aria-label="Câu ' + (i + 1) + '">' + (i + 1) + '</button>';
		});
		var btns = '';
		ord.forEach(function (o, i) {
			var on = cur === o.key;
			btns += '<button type="button" class="tnp-eqb e' + (i + 1) + (on ? ' is-selected' : '') + '" data-key="' + esc(o.key) + '" role="radio" aria-checked="' + on + '" aria-label="' + esc(o.text || '') + '" title="' + esc(o.text || '') + ' (phím ' + (i + 1) + ')"></button>';
		});
		var chosen = eqChosen(q, cur);
		this.html(
			'<div class="tnp-card tnp-quiz tnp-big tnp-eqs">' +
				'<div class="tnp-btop"><span class="tnp-count">Câu <b>' + (st.index + 1) + '</b> / ' + n + '</span>' +
					'<span class="tnp-bdone">Đã trả lời <b>' + answeredCount(st) + '</b></span>' +
					(st.showTimer ? '<span class="tnp-timer" title="Thời gian đã làm"></span>' : '') + '</div>' +
				'<div class="tnp-bar"><span style="width:' + Math.round(answeredCount(st) / n * 100) + '%"></span></div>' +
				'<div class="tnp-bmain">' +
					'<h3 class="tnp-btitle tnp-eqtitle">' + esc(q.prompt) + '</h3>' +
					bodyHtml(q) +
					'<div class="tnp-eqscale" role="radiogroup" aria-label="Mức độ đồng ý">' +
						'<div class="tnp-eqbtns">' + btns + '</div>' +
						'<div class="tnp-eqlabels"><span class="is-l">' + esc(ord[0].text || '') + '</span><span>' + esc(ord[2].text || '') + '</span><span class="is-r">' + esc(ord[4].text || '') + '</span></div>' +
					'</div>' +
					'<p class="tnp-eqchosen"' + (chosen ? '' : ' hidden') + '>' + chosen + '</p>' +
				'</div>' +
				'<div class="tnp-bdots"' + (st.dotsOpen ? '' : ' hidden') + '><div class="tnp-dots">' + dots + '</div></div>' +
				'<div class="tnp-nav tnp-bnav">' +
					'<button type="button" class="tnp-btn tnp-btn-ghost" data-act="prev"' + (st.index === 0 ? ' disabled' : '') + '>← Câu trước</button>' +
					'<button type="button" class="tnp-blist" data-act="list" aria-expanded="' + st.dotsOpen + '">Danh sách ' + n + ' câu</button>' +
					(last ? '<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>'
						: '<button type="button" class="tnp-btn" data-act="next">Câu tiếp →</button>') +
				'</div>' +
			'</div>'
		);
		this.root.querySelectorAll('.tnp-eqb').forEach(function (b) {
			b.onclick = function () { self.pickEq(b.getAttribute('data-key')); };
		});
		this.root.querySelectorAll('[data-go]').forEach(function (b) {
			b.onclick = function () { self.go(+b.getAttribute('data-go')); };
		});
		var on = function (act, fn) { var b = self.root.querySelector('[data-act="' + act + '"]'); if (b) { b.onclick = fn; } };
		on('prev', function () { self.go(st.index - 1); });
		on('next', function () { self.go(st.index + 1); });
		on('finish', function () { self.confirmFinish(); });
		on('list', function () {
			st.dotsOpen = !st.dotsOpen;
			var p = self.root.querySelector('.tnp-bdots');
			p.hidden = !st.dotsOpen;
			this.setAttribute('aria-expanded', st.dotsOpen);
			var c = p.querySelector('.tnp-dot.is-current');
			if (st.dotsOpen && c && c.scrollIntoView) { c.scrollIntoView({ block: 'nearest' }); }
		});
		this.bindKeys();
		this.tick();
	};

	Quiz.prototype.pickEq = function (key) {
		var self = this, st = this.st, q = st.questions[st.index], last = st.index === st.questions.length - 1;
		pick(st, q, key);
		this.track();
		this.root.querySelectorAll('.tnp-eqb').forEach(function (x) {
			var on = x.getAttribute('data-key') === key;
			x.classList.toggle('is-selected', on);
			x.setAttribute('aria-checked', on);
		});
		var c = this.root.querySelector('.tnp-eqchosen');
		if (c) { c.innerHTML = eqChosen(q, key); c.hidden = false; }
		var cur = this.root.querySelector('.tnp-dot.is-current');
		if (cur) { cur.classList.add('is-done'); }
		var dn = this.root.querySelector('.tnp-bdone b');
		if (dn) { dn.textContent = answeredCount(st); }
		var bar = this.root.querySelector('.tnp-bar span');
		if (bar) { bar.style.width = Math.round(answeredCount(st) / st.questions.length * 100) + '%'; }
		if (!last) { setTimeout(function () { if (self.st === st && st.stage === 'quiz' && st.questions[st.index] === q) { self.go(st.index + 1); } }, 350); }
	};

	/* ---------- MBTI, câu 2 đáp án: thang 5 mức (đề xuất C) ----------
	 * Giá trị gửi lên: "A:2" rất giống A, "A:1" hơi giống A, "=" phân vân, "B:1", "B:2".
	 * Máy chủ nhân điểm đáp án với mức (2 hoặc 1); phân vân không cộng cho bên nào. */
	function q2(st) { var q = st.questions[st.index]; return q && q.options.length === 2; }
	var SCALE = [
		{ cls: 'a2', label: 'Rất giống A', v: function (q) { return q.options[0].key + ':2'; } },
		{ cls: 'a1', label: 'Hơi giống A', v: function (q) { return q.options[0].key + ':1'; } },
		{ cls: 'mid', label: 'Phân vân', v: function () { return '='; } },
		{ cls: 'b1', label: 'Hơi giống B', v: function (q) { return q.options[1].key + ':1'; } },
		{ cls: 'b2', label: 'Rất giống B', v: function (q) { return q.options[1].key + ':2'; } }
	];

	Quiz.prototype.renderScale = function () {
		var self = this, st = this.st, q = st.questions[st.index], n = st.questions.length, last = st.index === n - 1;
		var cur = picked(st, q);
		var side = function (o, l, cls) {
			return '<div class="tnp-sside ' + cls + '">' +
				(o.img ? '<span class="tnp-opt-img"><img src="' + esc(o.img) + '" alt=""></span>' : '') +
				'<span><b>' + l + '</b> · ' + esc(o.text || '') + '</span></div>';
		};
		var dots = '';
		st.questions.forEach(function (qq, i) {
			dots += '<button type="button" class="tnp-dot' + (i === st.index ? ' is-current' : '') + (isAnswered(st, qq) ? ' is-done' : '') + '" data-go="' + i + '" aria-label="Câu ' + (i + 1) + '">' + (i + 1) + '</button>';
		});
		var btns = '';
		SCALE.forEach(function (s, i) {
			var v = s.v(q), on = cur === v;
			btns += '<button type="button" class="tnp-sbtn is-' + s.cls + (on ? ' is-selected' : '') + '" data-v="' + esc(v) + '" role="radio" aria-checked="' + on + '" aria-label="' + s.label + '" title="' + s.label + ' (phím ' + (i + 1) + ')"></button>';
		});
		this.html(
			'<div class="tnp-card tnp-quiz tnp-big tnp-scale">' +
				'<div class="tnp-btop"><span class="tnp-count">Câu <b>' + (st.index + 1) + '</b> / ' + n + '</span>' +
					'<span class="tnp-bdone">Đã trả lời <b>' + answeredCount(st) + '</b></span>' +
					(st.showTimer ? '<span class="tnp-timer" title="Thời gian đã làm"></span>' : '') + '</div>' +
				'<div class="tnp-bar"><span style="width:' + Math.round(answeredCount(st) / n * 100) + '%"></span></div>' +
				'<div class="tnp-bmain">' +
					'<h3 class="tnp-btitle tnp-stitle">' + esc(q.prompt) + '</h3>' +
					bodyHtml(q) +
					'<div class="tnp-srow">' +
						side(q.options[0], 'A', 'is-a') +
						'<div class="tnp-sscale" role="radiogroup" aria-label="Bạn giống A hay B hơn">' +
							'<div class="tnp-sbtns">' + btns + '</div>' +
							'<div class="tnp-slabels"><span class="is-a">Giống A</span><span>Phân vân</span><span class="is-b">Giống B</span></div>' +
						'</div>' +
						side(q.options[1], 'B', 'is-b') +
					'</div>' +
				'</div>' +
				'<div class="tnp-bdots"' + (st.dotsOpen ? '' : ' hidden') + '><div class="tnp-dots">' + dots + '</div></div>' +
				'<div class="tnp-nav tnp-bnav">' +
					'<button type="button" class="tnp-btn tnp-btn-ghost" data-act="prev"' + (st.index === 0 ? ' disabled' : '') + '>← Câu trước</button>' +
					'<button type="button" class="tnp-blist" data-act="list" aria-expanded="' + st.dotsOpen + '">Danh sách ' + n + ' câu</button>' +
					(last ? '<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>'
						: '<button type="button" class="tnp-btn" data-act="next">Câu tiếp →</button>') +
				'</div>' +
			'</div>'
		);
		this.root.querySelectorAll('.tnp-sbtn').forEach(function (b) {
			b.onclick = function () { self.pickScale(b.getAttribute('data-v')); };
		});
		this.root.querySelectorAll('[data-go]').forEach(function (b) {
			b.onclick = function () { self.go(+b.getAttribute('data-go')); };
		});
		var on = function (act, fn) { var b = self.root.querySelector('[data-act="' + act + '"]'); if (b) { b.onclick = fn; } };
		on('prev', function () { self.go(st.index - 1); });
		on('next', function () { self.go(st.index + 1); });
		on('finish', function () { self.confirmFinish(); });
		on('list', function () {
			st.dotsOpen = !st.dotsOpen;
			var p = self.root.querySelector('.tnp-bdots');
			p.hidden = !st.dotsOpen;
			this.setAttribute('aria-expanded', st.dotsOpen);
			var c = p.querySelector('.tnp-dot.is-current');
			if (st.dotsOpen && c && c.scrollIntoView) { c.scrollIntoView({ block: 'nearest' }); }
		});
		this.bindKeys();
		this.tick();
	};

	Quiz.prototype.pickScale = function (v) {
		var self = this, st = this.st, q = st.questions[st.index], last = st.index === st.questions.length - 1;
		st.answers[q.id] = v;
		this.track();
		this.root.querySelectorAll('.tnp-sbtn').forEach(function (x) {
			var on = x.getAttribute('data-v') === v;
			x.classList.toggle('is-selected', on);
			x.setAttribute('aria-checked', on);
		});
		if (!last) { setTimeout(function () { if (self.st === st && st.stage === 'quiz' && st.questions[st.index] === q) { self.go(st.index + 1); } }, 350); }
		else { this.renderQuestion(); }
	};

	// Phím tắt trên máy tính: A, B… chọn đáp án; ← → chuyển câu. Chỉ khi bài MBTI đang hiện trên màn hình.
	Quiz.prototype.bindKeys = function () {
		var self = this;
		if (this.keysBound) { return; }
		this.keysBound = true;
		document.addEventListener('keydown', function (e) {
			var st = self.st;
			if (!st || st.stage !== 'quiz' || !self.root.querySelector('.tnp-big') || self.root.querySelector('.tnp-pop') || !self.root.offsetParent) { return; }
			if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) { return; }
			if (e.key === 'ArrowRight' && st.index < st.questions.length - 1) { e.preventDefault(); self.go(st.index + 1); return; }
			if (e.key === 'ArrowLeft' && st.index > 0) { e.preventDefault(); self.go(st.index - 1); return; }
			var q = st.questions[st.index];
			if (self.root.querySelector('.tnp-eqs')) {
				var eo = eqOrder(q), ei = '12345'.indexOf(e.key);
				if (ei === -1) { ei = 'ABCDE'.indexOf(String(e.key || '').toUpperCase()); }
				if (ei !== -1 && e.key.length === 1 && eo[ei]) { e.preventDefault(); self.pickEq(eo[ei].key); }
				return;
			}
			if (self.root.querySelector('.tnp-hol')) {
				var hi = 'ABCDEFGH'.indexOf(String(e.key || '').toUpperCase());
				if (hi !== -1 && e.key.length === 1 && q && q.options[hi]) { e.preventDefault(); self.pickHol(q.options[hi].key); }
				return;
			}
			if (self.root.querySelector('.tnp-scale')) {
				var lv = '12345'.indexOf(e.key);
				if (lv !== -1 && e.key.length === 1) { e.preventDefault(); self.pickScale(SCALE[lv].v(q)); }
				return;
			}
			var i = 'ABCDEFGH'.indexOf(String(e.key || '').toUpperCase());
			if (i !== -1 && e.key.length === 1 && q && q.options[i]) { e.preventDefault(); self.pickBig(q.options[i].key); }
		});
	};

	/* Bài bắt buộc trả lời đủ: thông báo các câu còn trống, đưa tới câu đầu tiên còn thiếu. */
	Quiz.prototype.showMissing = function (goTo) {
		var self = this, st = this.st, miss = [];
		st.questions.forEach(function (q, i) { if (!isAnswered(st, q)) { miss.push(i); } });
		if (!miss.length) { return; }
		goTo = goTo || function (i) { self.go(i); };
		var old = this.root.querySelector('.tnp-pop');
		if (old) { old.remove(); }
		var box = document.createElement('div');
		box.className = 'tnp-pop';
		box.innerHTML =
			'<div class="tnp-pop-box" role="alertdialog" aria-modal="true" aria-describedby="tnp-pop-d">' +
				'<p id="tnp-pop-d">Bạn còn ' + miss.length + ' câu chưa trả lời. Vui lòng trả lời toàn bộ câu hỏi để nhận kết quả chính xác.</p>' +
				'<div class="tnp-pop-acts">' +
					'<button type="button" class="tnp-pop-btn is-close" data-pop="close">Đóng</button>' +
					'<button type="button" class="tnp-pop-btn is-go" data-pop="go">Đến câu chưa làm</button>' +
				'</div>' +
			'</div>';
		var card = this.root.querySelector('.tnp-card') || this.root;
		card.appendChild(box);
		var close = function () { box.remove(); document.removeEventListener('keydown', esc_); };
		var esc_ = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
		document.addEventListener('keydown', esc_);
		box.onclick = function (e) {
			var t = e.target.closest ? e.target.closest('[data-pop]') : null;
			if (e.target === box || (t && t.getAttribute('data-pop') === 'close')) { close(); return; }
			if (!t) { return; }
			var i = miss[0];
			close();
			goTo(i);
		};
		var first = box.querySelector('[data-pop="go"]');
		if (first) { first.focus(); }
	};

	Quiz.prototype.confirmFinish = function () {
		var miss = this.st.questions.length - answeredCount(this.st);
		if (miss > 0 && this.st.full) { this.showMissing(); return false; }
		if (miss > 0 && !window.confirm('Bạn còn ' + miss + ' câu chưa trả lời. Vẫn nộp bài?')) { return false; }
		this.finishQuestions(false);
		return true;
	};

	/* ---------- Dải câu: tất cả câu trên một trang, cuộn để làm ---------- */
	Quiz.prototype.renderList = function () {
		var self = this, st = this.st, n = st.questions.length;
		st.flags = st.flags || {};
		var items = '';
		st.questions.forEach(function (q, i) {
			items += '<section class="tnp-litem' + (st.flags[q.id] ? ' is-flagged' : '') + '" data-qi="' + i + '" id="tnp-q-' + esc(q.id) + '">' +
				'<h3 class="tnp-qtitle"><span>Câu ' + (i + 1) + '</span>' + esc(q.prompt) + '</h3>' +
				bodyHtml(q) + optsHtml(st, q) +
				'<div class="tnp-litem-foot"><button type="button" class="tnp-flag" data-flag="' + esc(q.id) + '" aria-pressed="' + !!st.flags[q.id] + '">Lát kiểm tra lại <i aria-hidden="true"></i></button></div>' +
			'</section>';
		});
		this.html(
			'<div class="tnp-card tnp-quiz tnp-list">' +
				topHtml(st, '<b class="tnp-lcount">' + answeredCount(st) + '</b>/' + n + ' câu đã trả lời') +
				'<div class="tnp-litems">' + items + '</div>' +
				'<div class="tnp-nav tnp-lnav">' +
					'<span class="tnp-lstat"></span>' +
					'<button type="button" class="tnp-btn" data-act="finish">Nộp bài</button>' +
				'</div>' +
			'</div>'
		);
		var stat = this.root.querySelector('.tnp-lstat'), count = this.root.querySelector('.tnp-lcount'), bar = this.root.querySelector('.tnp-bar span');
		var update = function () {
			var done = answeredCount(st), flagged = Object.keys(st.flags).filter(function (k) { return st.flags[k]; }).length;
			count.textContent = done;
			bar.style.width = Math.round(done / n * 100) + '%';
			stat.innerHTML = '<b>' + done + '/' + n + '</b> câu' + (flagged ? ' · <a href="#" data-jump="flag">' + flagged + ' câu cần xem lại</a>' : '');
		};
		update();

		this.root.querySelectorAll('.tnp-opt').forEach(function (b) {
			b.onclick = function () {
				var q = st.questions[+b.closest('.tnp-litem').getAttribute('data-qi')];
				pick(st, q, b.getAttribute('data-key'));
				self.track();
				syncOpts(self.root, st, q);
				b.closest('.tnp-litem').classList.remove('is-missing');
				update();
			};
		});
		this.root.querySelectorAll('[data-flag]').forEach(function (b) {
			b.onclick = function () {
				var id = b.getAttribute('data-flag');
				st.flags[id] = !st.flags[id];
				b.setAttribute('aria-pressed', st.flags[id]);
				b.closest('.tnp-litem').classList.toggle('is-flagged', st.flags[id]);
				update();
			};
		});
		var jump = function (el) {
			if (!el) { return; }
			el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		};
		stat.onclick = function (e) {
			if (e.target.getAttribute('data-jump') !== 'flag') { return; }
			e.preventDefault();
			jump(self.root.querySelector('.tnp-litem.is-flagged'));
		};
		this.root.querySelector('[data-act="finish"]').onclick = function () {
			var missing = st.questions.filter(function (q) { return !isAnswered(st, q); });
			if (missing.length) {
				self.root.querySelectorAll('.tnp-litem').forEach(function (el) {
					el.classList.toggle('is-missing', !isAnswered(st, st.questions[+el.getAttribute('data-qi')]));
				});
				if (st.full) { self.showMissing(function (i) { jump(self.root.querySelector('#tnp-q-' + st.questions[i].id)); }); return; }
				if (!window.confirm('Bạn còn ' + missing.length + ' câu chưa trả lời (đánh dấu đỏ). Vẫn nộp bài?')) {
					jump(self.root.querySelector('#tnp-q-' + missing[0].id));
					return;
				}
			}
			self.finishQuestions(false);
		};
		this.tick();
	};

	/* ---------- Cả câu (đề + ảnh + đáp án + nút) nằm gọn trong một màn hình / cửa sổ bật lên ---------- */
	var mobile = window.matchMedia ? window.matchMedia('(max-width:600px)') : { matches: false };

	// Chiều cao phần đầu trang đang dính trên cùng (vd header Flatsome khi cuộn), để không che đề bài.
	function stuckTop() {
		var el = document.elementFromPoint(window.innerWidth / 2, 2), h = 0;
		for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
			var pos = window.getComputedStyle(el).position;
			if (pos === 'fixed' || pos === 'sticky') {
				var b = el.getBoundingClientRect().bottom;
				if (b > 0 && b < window.innerHeight / 3) { h = b; }
			}
		}
		return h;
	}

	Quiz.prototype.fit = function (align) {
		var self = this, card = this.root.querySelector('.tnp-quiz');
		if (!card || card.classList.contains('tnp-list')) { return; } // dải câu: cuộn tự nhiên, không co ảnh
		var qimg = card.querySelector('.tnp-qimg img'), oimg = card.querySelector('.tnp-opts.is-cards .tnp-opt-img');
		card.style.removeProperty('--qimg-h');
		card.style.removeProperty('--opt-h');
		card.classList.toggle('is-fit', !!(qimg || oimg));
		if (!card.classList.contains('is-fit')) { return; }

		if (!this.fitBound) { // ảnh tải xong thì tính lại; lắng nghe một lần cho mỗi khung
			this.fitBound = true;
			this.root.addEventListener('load', function (e) { if (e.target.tagName === 'IMG') { self.fit(false); } }, true);
			window.addEventListener('resize', function () { clearTimeout(self.fitT); self.fitT = setTimeout(function () { self.fit(false); }, 150); });
		}

		var sc = this.scroller(), box = sc ? sc.getBoundingClientRect() : null;
		var top = sc ? box.top : stuckTop(), bottom = sc ? box.bottom : window.innerHeight;
		if (align && !sc && mobile.matches) {
			var y = card.getBoundingClientRect().top - top - 6;
			if (Math.abs(y) > 2) { window.scrollBy(0, y); top = stuckTop(); }
		}
		var opts = card.querySelector('.tnp-opts'), nav = card.querySelector('.tnp-nav');
		var avail = bottom - top - 6;
		var ctop = card.getBoundingClientRect().top;
		var lead = sc ? ctop + sc.scrollTop - top : 0; // khoảng đệm phía trên thẻ trong cửa sổ bật lên
		// Nút điều hướng dính đáy (điện thoại): cần chỗ cho đáp án + nút; nếu không dính: tới hết nút (gồm dãy số câu).
		var sticky = window.getComputedStyle(nav).position === 'sticky';
		var used = lead + (sticky ? opts.getBoundingClientRect().bottom - ctop + nav.offsetHeight + 12 : nav.getBoundingClientRect().bottom - ctop + 8);
		var over = used - avail;
		if (over <= 0) { return; }

		// Chia lại chiều cao còn lại: ảnh đề ~1/2 (tối thiểu 140px), phần còn lại cho các hàng ảnh đáp án (tối thiểu 46px).
		var cols = parseInt(opts.style.getPropertyValue('--cols'), 10) || 3;
		var rows = oimg ? Math.ceil(opts.children.length / cols) : 0;
		var qh = qimg ? qimg.getBoundingClientRect().height : 0, oh = oimg ? oimg.getBoundingClientRect().height : 0;
		var room = qh + rows * oh - over;
		if (room <= 0 && !qh) { return; }
		var nq = qh ? Math.min(qh, Math.max(140, Math.floor(rows ? room * 0.55 : room))) : 0;
		var no = rows ? Math.min(oh, Math.max(46, Math.floor((room - nq) / rows))) : 0;
		if (qh) { card.style.setProperty('--qimg-h', nq + 'px'); }
		if (oh && no < oh) { card.style.setProperty('--opt-h', no + 'px'); }
	};

	Quiz.prototype.go = function (i) {
		if (i < 0 || i >= this.st.questions.length) { return; }
		this.lap();
		this.st.index = i;
		this.renderQuestion();
	};

	Quiz.prototype.finishQuestions = function (timeout) {
		clearInterval(this.timer);
		if (this.st.stage === 'quiz') { this.lap(); this.event('submit'); }
		if (!this.st.finishedAt) { this.st.finishedAt = Date.now(); }
		this.st.stage = 'age';
		if (this.st.needsAge) { this.renderAge(timeout); } else { this.renderSubmitting(timeout); }
	};

	/* Test tính cách: không hỏi tuổi, chấm điểm ngay. */
	Quiz.prototype.renderSubmitting = function (timeout) {
		var self = this;
		this.html(
			'<div class="tnp-card tnp-age">' +
				(timeout ? '<div class="tnp-note">⏰ Đã hết giờ làm bài. Các câu bạn đã trả lời vẫn được tính.</div>' : '') +
				'<div class="tnp-msg-icon" aria-hidden="true">✨</div>' +
				'<p>Đang phân tích câu trả lời của bạn…</p>' +
				'<div class="tnp-err" hidden></div>' +
				'<div class="tnp-actions"><button type="button" class="tnp-btn" disabled>Đang chấm điểm…</button></div>' +
			'</div>'
		);
		var btn = this.root.querySelector('.tnp-btn');
		btn.onclick = function () { self.submit(btn); };
		this.submit(btn);
	};

	/* ---------- Bước cuối: nhập tuổi ---------- */
	Quiz.prototype.renderAge = function (timeout) {
		var self = this, st = this.st;
		clearInterval(this.timer);
		if (!st.finishedAt) { st.finishedAt = st.limit ? Math.min(Date.now(), st.startedAt + st.limit * 1000) : Date.now(); st.stage = 'age'; }
		this.html(
			'<form class="tnp-card tnp-age">' +
				(timeout ? '<div class="tnp-note">⏰ Đã hết giờ làm bài. Các câu bạn đã trả lời vẫn được tính điểm.</div>' : '') +
				'<div class="tnp-msg-icon" aria-hidden="true">🎂</div>' +
				'<h3 class="tnp-qtitle"><span>' + (st.questions.length + 1) + '.</span> Bạn bao nhiêu tuổi?</h3>' +
				'<p>' + esc(this.cfg.ageNote) + '</p>' +
				'<label class="tnp-age-field"><input type="number" name="age" min="5" max="100" inputmode="numeric" required placeholder="Ví dụ: 22" value="' + esc(st.age || '') + '"><span>tuổi</span></label>' +
				'<div class="tnp-err" hidden></div>' +
				'<div class="tnp-actions"><button type="submit" class="tnp-btn">Xem kết quả IQ</button></div>' +
			'</form>'
		);
		var form = this.root.querySelector('form'), input = form.querySelector('input');
		input.focus({ preventScroll: true });
		form.onsubmit = function (e) {
			e.preventDefault();
			var age = parseInt(input.value, 10);
			var err = form.querySelector('.tnp-err');
			if (!(age >= 5 && age <= 100)) {
				err.textContent = 'Vui lòng nhập tuổi từ 5 đến 100.';
				err.hidden = false;
				return;
			}
			st.age = age;
			self.submit(form.querySelector('button'));
		};
	};

	Quiz.prototype.send = function (code, noTask) {
		var st = this.st;
		return fetch(this.cfg.api + '/submit', {
			method: 'POST',
			credentials: 'same-origin',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				token: st.token,
				answers: st.answers,
				age: st.needsAge ? st.age : 0,
				elapsed: Math.round((st.finishedAt - st.startedAt) / 1000),
				task_code: code || '',
				no_task: noTask ? 1 : 0,
				qtimes: st.qt || {},
				page: window.location.href
			})
		}).then(function (r) { return r.json().then(function (d) { if (!r.ok) { throw d; } return d; }); });
	};

	Quiz.prototype.submit = function (btn) {
		var self = this, st = this.st;
		if (st.task && !st.unlocked) { this.taskGate(btn); return; }
		btn.disabled = true;
		btn.textContent = 'Đang chấm điểm…';
		this.send('')
			.then(function (res) {
				st.stage = 'done';
				self.renderResult(res);
			})
			.catch(function (e) {
				btn.disabled = false;
				btn.textContent = 'Thử lại';
				self.showErr((e && e.message) || 'Không gửi được bài. Kiểm tra kết nối mạng rồi thử lại.');
			});
	};

	Quiz.prototype.showErr = function (msg) {
		var err = this.root.querySelector('.tnp-err');
		if (err) { err.textContent = msg; err.hidden = !msg; }
	};

	/* ---------- Nhiệm vụ (Traffic Hila): làm nhiệm vụ, nhập mã đúng mới xem được kết quả ---------- */
	var scripts = {};
	function loadScript(src) {
		if (window.IATSPopup) { return Promise.resolve(); }
		if (!scripts[src]) {
			scripts[src] = new Promise(function (ok, fail) {
				var s = document.createElement('script');
				s.src = src;
				s.onload = function () { if (window.IATSPopup) { ok(); } else { fail(); } };
				s.onerror = function () { delete scripts[src]; s.remove(); fail(); };
				document.body.appendChild(s);
			});
		}
		return scripts[src];
	}

	// Nguồn truy cập gửi kèm khi lấy nhiệm vụ (giống popup Traffic Hila).
	function trafficSource() {
		var data = null;
		try {
			data = JSON.parse(localStorage.getItem('tqp_traffic_source') || sessionStorage.getItem('tqp_traffic_source') ||
				localStorage.getItem('ts_traffic_source') || sessionStorage.getItem('ts_traffic_source'));
		} catch (e) { /* bỏ qua */ }
		if (!data) {
			var q = new URLSearchParams(window.location.search);
			data = {
				utm_source: q.get('utm_source') || '', utm_medium: q.get('utm_medium') || '', utm_campaign: q.get('utm_campaign') || '',
				click_id: q.get('gclid') || q.get('fbclid') || q.get('ttclid') || q.get('gbraid') || q.get('wbraid') || q.get('gad_source') || '',
				referrer: document.referrer || ''
			};
		}
		return JSON.stringify(data);
	}

	// Hỏi Traffic Hila còn nhiệm vụ cho người này không: 'task' | 'none' (hết nhiệm vụ) | 'down' (lỗi mạng / máy chủ).
	// Nhiệm vụ được giữ cho IP này 60 phút, nên popup mở ngay sau đó hiện đúng nhiệm vụ vừa lấy.
	function checkTask(task) {
		var ctrl = window.AbortController ? new AbortController() : null;
		var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 15000);
		return fetch(task.api + '/task?tag=' + encodeURIComponent(task.tag || '') + '&url=' + encodeURIComponent(window.location.href) +
			'&ts_source=' + encodeURIComponent(trafficSource()), ctrl ? { signal: ctrl.signal } : {})
			.then(function (r) { return r.json(); })
			.then(function (j) {
				clearTimeout(timer);
				if (j && j.success && j.data && j.data.id) { return 'task'; }
				return j && j.success === false ? 'none' : 'down';
			}, function () { clearTimeout(timer); return 'down'; });
	}

	Quiz.prototype.taskGate = function (btn) {
		var self = this, st = this.st, label = /^Đang/.test(btn.textContent) ? 'Xem kết quả' : btn.textContent;
		var fail = function (msg) {
			btn.disabled = false;
			btn.textContent = label;
			self.showErr(msg);
		};
		btn.disabled = true;
		btn.textContent = 'Đang chấm điểm…';
		this.showErr('');
		(st.task.api ? checkTask(st.task) : Promise.resolve('task')).then(function (state) {
			if (state === 'down') {
				fail('Không tải được nhiệm vụ. Kiểm tra kết nối mạng rồi bấm lại.');
				return;
			}
			if (state === 'none') { // hết nhiệm vụ cho người này: xem kết quả luôn
				btn.textContent = 'Đang chấm điểm…';
				self.send('', true).then(function (res) {
					st.unlocked = true;
					st.stage = 'done';
					self.renderResult(res);
				}, function (e) {
					if (e && e.code === 'tnp_task_available') { self.openTaskPopup(btn, label); return; }
					fail((e && e.message) || 'Không gửi được bài. Kiểm tra kết nối mạng rồi thử lại.');
				});
				return;
			}
			self.openTaskPopup(btn, label);
		});
	};

	// Popup Traffic Hila đổi nút sang "Đang tải nhiệm vụ…" khi bấm lấy lại nhiệm vụ: trong bài test hiện "Đang chấm điểm…".
	function relabelTaskPopup() {
		var host = document.body.lastElementChild, root = host && host.shadowRoot;
		if (!root || !window.MutationObserver) { return; }
		var fix = function () {
			var els = root.querySelectorAll('button, a, div, span');
			for (var i = 0; i < els.length; i++) {
				var el = els[i];
				if (el.children.length === 0 && /^\s*Đang tải nhiệm vụ/i.test(el.textContent)) { el.textContent = 'Đang chấm điểm…'; }
			}
		};
		var mo = new MutationObserver(function () {
			if (!host.isConnected) { mo.disconnect(); return; }
			fix();
		});
		mo.observe(root, { childList: true, subtree: true, characterData: true });
		fix();
	}

	Quiz.prototype.openTaskPopup = function (btn, label) {
		var self = this, st = this.st;
		loadScript(st.task.script).then(function () {
			btn.disabled = false;
			btn.textContent = label;
			self.taskPopup = window.IATSPopup.open({
				tag: st.task.tag,
				mode: 'result',
				onSubmit: function (code) {
					return self.send(code).then(function (res) {
						st.unlocked = true;
						self.taskPopup = null;
						setTimeout(function () { st.stage = 'done'; self.renderResult(res); }, 0);
						return { success: true };
					}, function (e) {
						return { success: false, message: (e && e.message) || 'Không kiểm tra được mã. Vui lòng thử lại.' };
					});
				},
				onClose: function () { self.taskPopup = null; }
			});
			relabelTaskPopup();
		}, function () {
			btn.disabled = false;
			btn.textContent = label;
			self.showErr('Không tải được nhiệm vụ. Kiểm tra kết nối mạng rồi bấm lại.');
		});
	};

	/* ---------- Kết quả ---------- */
	// Đường cong phân phối chuẩn, tô phần dân số thấp hơn và đánh dấu vị trí IQ của người làm.
	function bell(iq) {
		var W = 600, H = 190, base = 160, lo = 40, hi = 160;
		var x = function (v) { return 20 + (v - lo) / (hi - lo) * (W - 40); };
		var y = function (v) { return base - 130 * Math.exp(-Math.pow((v - 100) / 15, 2) / 2); };
		var line = '', area = '', v;
		for (v = lo; v <= hi; v += 1) { line += (v === lo ? 'M' : 'L') + x(v).toFixed(1) + ',' + y(v).toFixed(1); }
		var cap = Math.max(lo, Math.min(hi, iq));
		area = 'M' + x(lo) + ',' + base;
		for (v = lo; v <= cap; v += 1) { area += 'L' + x(v).toFixed(1) + ',' + y(v).toFixed(1); }
		area += 'L' + x(cap).toFixed(1) + ',' + y(cap).toFixed(1) + 'L' + x(cap).toFixed(1) + ',' + base + 'Z';
		var ticks = '';
		[55, 70, 85, 100, 115, 130, 145].forEach(function (t) {
			ticks += '<line x1="' + x(t) + '" y1="' + base + '" x2="' + x(t) + '" y2="' + (base + 5) + '" stroke="#cbd5e1"/>' +
				'<text x="' + x(t) + '" y="' + (base + 20) + '" text-anchor="middle">' + t + '</text>';
		});
		var mx = x(cap), my = y(cap);
		return '<svg class="tnp-bell" viewBox="0 0 ' + W + ' ' + (H + 10) + '" role="img" aria-label="Vị trí điểm IQ ' + iq + ' trên phân phối chuẩn">' +
			'<defs><linearGradient id="tnpBellFill" x1="0" x2="1"><stop offset="0" stop-color="#6366f1" stop-opacity=".15"/><stop offset="1" stop-color="#06b6d4" stop-opacity=".45"/></linearGradient></defs>' +
			'<path d="' + area + '" fill="url(#tnpBellFill)"/>' +
			'<path d="' + line + '" fill="none" stroke="#6366f1" stroke-width="3"/>' +
			'<line x1="20" y1="' + base + '" x2="' + (W - 20) + '" y2="' + base + '" stroke="#cbd5e1"/>' + ticks +
			'<line x1="' + mx + '" y1="' + (my - 26) + '" x2="' + mx + '" y2="' + base + '" stroke="#0f172a" stroke-width="2" stroke-dasharray="4 4"/>' +
			'<circle cx="' + mx + '" cy="' + my + '" r="7" fill="#fff" stroke="#4f46e5" stroke-width="4"/>' +
			'<rect x="' + (mx - 34) + '" y="' + (my - 54) + '" width="68" height="26" rx="13" fill="#0f172a"/>' +
			'<text x="' + mx + '" y="' + (my - 36) + '" text-anchor="middle" fill="#fff" font-weight="700">IQ ' + iq + '</text>' +
		'</svg>';
	}

	Quiz.prototype.renderResult = function (r) {
		var fn = { eq: 'renderEq', aq: 'renderAq', disc: 'renderDisc', mbti: 'renderMbti', holland: 'renderHolland' }[r.kind];
		if (fn) { this[fn](r); } else { this.renderIq(r); }
		var self = this, again = this.root.querySelector('[data-act="again"]');
		if (again) { again.onclick = function () { self.start(); }; }
	};

	/* Khung chung cho trang kết quả các test tính cách. */
	function list(arr) { return '<ul>' + (arr || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
	function chips(arr) { return '<div class="tnp-chips">' + (arr || []).map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>'; }
	function bars(items, cls) {
		return '<div class="tnp-traits ' + (cls || '') + '">' + items.map(function (b) {
			return '<div class="tnp-trait tnp-trait-' + esc(b.key) + '"><div class="tnp-cat-head"><span>' + esc(b.name) + '</span><b>' + b.pct + '%</b></div>' +
				'<div class="tnp-bar"><span style="width:' + Math.max(3, b.pct) + '%"></span></div></div>';
		}).join('') + '</div>';
	}
	function shell(top, body, note) {
		return '<div class="tnp-card tnp-result">' + top + body +
			'<p class="tnp-disclaimer">' + esc(note) + '</p>' +
			'<div class="tnp-actions"><button type="button" class="tnp-btn" data-act="again">Làm lại bài test</button></div>' +
		'</div>';
	}
	var NOTE = 'Kết quả mang tính tham khảo, giúp bạn hiểu thêm về bản thân; không phải chẩn đoán tâm lý hay đánh giá chuyên môn.';

	Quiz.prototype.renderEq = function (r) {
		var focus = '';
		if (r.strong || r.weak) {
			focus = '<div class="tnp-focus">' +
				(r.strong ? '<div><span>💪 Điểm mạnh nhất</span><b>' + esc(r.strong.name) + '</b></div>' : '') +
				(r.weak ? '<div><span>🎯 Nên rèn luyện thêm</span><b>' + esc(r.weak.name) + '</b><p>' + esc(r.weak.tip) + '</p></div>' : '') +
			'</div>';
		}
		this.html(shell(
			'<div class="tnp-result-top"><div class="tnp-score tnp-score-eq"><span>Điểm EQ của bạn</span><b>' + r.score + '</b><em>' + esc(r.level.name) + '</em></div>' +
			'<div class="tnp-result-text"><p class="tnp-pct">Trí tuệ cảm xúc: <b>' + esc(r.level.name) + '</b></p><p>' + esc(r.level.desc) + '</p>' +
			'<div class="tnp-meter"><span style="width:' + r.score + '%"></span></div><div class="tnp-meter-lbl"><span>0</span><span>50</span><span>100</span></div></div></div>',
			(r.bars.length ? '<div class="tnp-section"><h4>5 thành phần của trí tuệ cảm xúc</h4>' + focus + bars(r.bars) + '</div>' : ''),
			NOTE
		));
	};

	Quiz.prototype.renderAq = function (r) {
		var focus = '';
		if (r.strong || r.weak) {
			focus = '<div class="tnp-focus">' +
				(r.strong ? '<div><span>💪 Yếu tố mạnh nhất</span><b>' + esc(r.strong.name) + '</b></div>' : '') +
				(r.weak ? '<div><span>🎯 Nên rèn luyện thêm</span><b>' + esc(r.weak.name) + '</b><p>' + esc(r.weak.tip) + '</p></div>' : '') +
			'</div>';
		}
		this.html(shell(
			'<div class="tnp-result-top"><div class="tnp-score tnp-score-eq"><span>Điểm AQ của bạn</span><b>' + r.score + '</b><em>' + esc(r.level.name) + '</em></div>' +
			'<div class="tnp-result-text"><p class="tnp-pct">Chỉ số vượt khó: <b>' + esc(r.level.name) + '</b></p><p>' + esc(r.level.desc) + '</p>' +
			'<div class="tnp-meter"><span style="width:' + r.score + '%"></span></div><div class="tnp-meter-lbl"><span>0</span><span>50</span><span>100</span></div></div></div>',
			(r.bars.length ? '<div class="tnp-section"><h4>4 yếu tố vượt khó (CORE)</h4>' + focus + bars(r.bars) + '</div>' : ''),
			NOTE
		));
	};

	Quiz.prototype.renderDisc = function (r) {
		var P = r.primary, S = r.secondary;
		this.html(shell(
			'<div class="tnp-result-top"><div class="tnp-score tnp-score-disc tnp-disc-' + esc(P.key) + '"><span>Nhóm DISC của bạn</span><b>' + esc(r.code) + '</b><em>' + esc(P.name) + '</em></div>' +
			'<div class="tnp-result-text"><p class="tnp-pct">' + esc(P.summary) + '</p><p>' + esc(P.desc) + '</p>' +
			(S ? '<p>Nhóm phụ: <b>' + esc(S.name) + '</b> — ' + esc(S.summary) + '</p>' : '') + '</div></div>',
			'<div class="tnp-section"><h4>Biểu đồ DISC của bạn</h4>' + bars(r.bars, 'tnp-traits-disc') + '</div>' +
			'<div class="tnp-section"><div class="tnp-two">' +
				'<div class="tnp-box"><h5>Điểm mạnh</h5>' + list(P.strengths) + '</div>' +
				'<div class="tnp-box"><h5>Điều cần lưu ý</h5>' + list(P.watch) + '</div>' +
			'</div></div>' +
			'<div class="tnp-section"><h4>Trong công việc</h4><p>' + esc(P.work) + '</p><p class="tnp-tip">💬 ' + esc(P.talk) + '</p></div>',
			NOTE
		));
	};

	Quiz.prototype.renderMbti = function (r) {
		var T = r.type;
		var axes = r.axes.map(function (a) {
			var leftWin = a.pick === a.left.key;
			return '<div class="tnp-axis"><div class="tnp-axis-title">' + esc(a.title) + '</div>' +
				'<div class="tnp-axis-row"><span class="' + (leftWin ? 'is-pick' : '') + '"><b>' + esc(a.left.key) + '</b> ' + esc(a.left.name) + ' ' + a.left.pct + '%</span>' +
				'<span class="' + (leftWin ? '' : 'is-pick') + '">' + a.right.pct + '% ' + esc(a.right.name) + ' <b>' + esc(a.right.key) + '</b></span></div>' +
				'<div class="tnp-axis-bar"><span style="width:' + a.left.pct + '%"></span></div></div>';
		}).join('');
		this.html(shell(
			'<div class="tnp-result-top"><div class="tnp-score tnp-score-mbti"><span>Nhóm tính cách MBTI</span><b>' + esc(T.code) + '</b><em>' + esc(T.name) + '</em></div>' +
			'<div class="tnp-result-text"><p class="tnp-pct">' + esc(T.code) + ' – ' + esc(T.name) + ' <small>(' + esc(T.group) + ')</small></p><p>' + esc(T.desc) + '</p></div></div>',
			'<div class="tnp-section"><h4>Xu hướng của bạn trên 4 cặp tính cách</h4>' + axes + '</div>' +
			'<div class="tnp-section"><div class="tnp-two">' +
				'<div class="tnp-box"><h5>Điểm mạnh</h5>' + list(T.strengths) + '</div>' +
				'<div class="tnp-box"><h5>Điều cần lưu ý</h5>' + list(T.watch) + '</div>' +
			'</div></div>' +
			'<div class="tnp-section"><h4>Nghề nghiệp gợi ý</h4>' + chips(T.careers) + '</div>',
			NOTE
		));
	};

	Quiz.prototype.renderHolland = function (r) {
		var tops = r.top.map(function (t, i) {
			return '<div class="tnp-hcard"><div class="tnp-hcard-head"><span class="tnp-hletter">' + esc(t.key) + '</span><div><b>' + (i + 1) + '. ' + esc(t.name) + '</b><small>' + t.pct + '% mức độ yêu thích</small></div></div>' +
				'<p>' + esc(t.desc) + '</p>' + chips(t.careers) + '</div>';
		}).join('');
		this.html(shell(
			'<div class="tnp-result-top"><div class="tnp-score tnp-score-holland"><span>Mã Holland của bạn</span><b>' + esc(r.code) + '</b><em>' + esc(r.top[0].name) + '</em></div>' +
			'<div class="tnp-result-text"><p class="tnp-pct">Nhóm sở thích nổi bật: <b>' + r.top.map(function (t) { return esc(t.name); }).join(', ') + '</b></p>' +
			'<p>Mã Holland gồm 3 nhóm bạn yêu thích nhất, theo thứ tự. Nghề nghiệp phù hợp thường nằm ở chỗ giao nhau của các nhóm này.</p></div></div>',
			'<div class="tnp-section"><h4>3 nhóm sở thích nổi bật</h4><div class="tnp-hcards">' + tops + '</div></div>' +
			'<div class="tnp-section"><h4>Mức độ yêu thích 6 nhóm nghề</h4>' + bars(r.bars) + '</div>',
			'Kết quả mang tính tham khảo cho định hướng nghề nghiệp; hãy kết hợp với năng lực, điều kiện và tư vấn của thầy cô, chuyên gia.'
		));
	};

	Quiz.prototype.renderIq = function (r) {
		var self = this, L = r.label;
		var rank = Math.max(1, Math.round(100 - r.percentile));

		var cats = r.categories.slice().sort(function (a, b) { return b.pct - a.pct; });
		var catHtml = '';
		cats.forEach(function (c) {
			catHtml += '<div class="tnp-cat">' +
				'<div class="tnp-cat-head"><span>' + esc(c.name) + '</span><b class="tnp-lvl tnp-lvl-' + (c.pct >= 80 ? 4 : c.pct >= 60 ? 3 : c.pct >= 40 ? 2 : 1) + '">' + esc(c.level) + '</b></div>' +
				'<div class="tnp-bar"><span style="width:' + Math.max(4, c.pct) + '%"></span></div>' +
				'<p>' + esc(c.about) + '</p>' +
			'</div>';
		});
		var strong = cats[0], weak = cats[cats.length - 1];
		var focus = '';
		if (cats.length > 1 && strong.pct !== weak.pct) {
			focus = '<div class="tnp-focus">' +
				'<div><span>💪 Điểm mạnh nhất</span><b>' + esc(strong.name) + '</b><p>' + esc(strong.about) + '</p></div>' +
				'<div><span>🎯 Nên luyện thêm</span><b>' + esc(weak.name) + '</b><p>' + esc(weak.tip) + '</p></div>' +
			'</div>';
		}

		var list = function (arr) { return '<ul>' + arr.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };

		var lv = '';
		r.levels.forEach(function (l, i) {
			lv += '<tr' + (i === L.index ? ' class="is-you"' : '') + '><td>' + esc(l.range) + '</td><td>' + esc(l.name) + (i === L.index ? ' <em>Bạn ở đây</em>' : '') + '</td><td>' + esc(l.share) + '</td></tr>';
		});

		this.html(
			'<div class="tnp-card tnp-result">' +
				'<div class="tnp-result-top">' +
					'<div class="tnp-score"><span>Chỉ số IQ của bạn</span><b>' + r.iq + '</b><em>' + esc(L.name) + '</em></div>' +
					'<div class="tnp-result-text">' +
						'<p class="tnp-pct">Cao hơn khoảng <b>' + r.percentile + '%</b> người cùng độ tuổi</p>' +
						'<p>Nếu xếp 100 người cùng độ tuổi theo điểm IQ, bạn đứng ở khoảng <b>vị trí thứ ' + rank + '</b>.</p>' +
					'</div>' +
				'</div>' +
				'<div class="tnp-section"><h4>Bạn đang ở đâu trên thang IQ?</h4>' + bell(r.iq) + '</div>' +
				'<div class="tnp-section"><h4>Ý nghĩa kết quả: ' + esc(L.name) + '</h4><p>' + esc(L.desc) + '</p>' +
					'<div class="tnp-two">' +
						'<div class="tnp-box"><h5>Đặc điểm thường gặp</h5>' + list(L.traits) + '</div>' +
						'<div class="tnp-box"><h5>Gợi ý phát triển</h5>' + list(L.tips) + '</div>' +
					'</div>' +
				'</div>' +
				(catHtml ? '<div class="tnp-section"><h4>Phân tích theo nhóm năng lực</h4>' + focus + '<div class="tnp-cats">' + catHtml + '</div></div>' : '') +
				'<div class="tnp-section"><h4>Thang xếp loại IQ</h4><table class="tnp-levels"><thead><tr><th>Điểm IQ</th><th>Xếp loại</th><th>Tỷ lệ dân số</th></tr></thead><tbody>' + lv + '</tbody></table></div>' +
				'<p class="tnp-disclaimer">Kết quả online mang tính tham khảo, không thay thế đánh giá lâm sàng bằng bộ công cụ chuẩn (WAIS, Stanford–Binet).</p>' +
				'<div class="tnp-actions"><button type="button" class="tnp-btn" data-act="again">Làm lại bài test</button></div>' +
			'</div>'
		);
		this.root.querySelector('[data-act="again"]').onclick = function () { self.start(); };
	};

	Quiz.prototype.error = function (msg) {
		var self = this;
		this.html('<div class="tnp-card tnp-msg"><div class="tnp-msg-icon" aria-hidden="true">⚠️</div><p>' + esc(msg) + '</p><div class="tnp-actions"><button type="button" class="tnp-btn" data-act="retry">Thử lại</button></div></div>');
		this.root.querySelector('[data-act="retry"]').onclick = function () { self.start(); };
	};

	function mount(el) {
		if (!el.tnpQuiz) { el.tnpQuiz = new Quiz(el); }
		return el.tnpQuiz;
	}
	function boot() {
		document.querySelectorAll('.tnp-iq[data-config]').forEach(mount);
	}
	window.TNPQuiz = { mount: mount };
	if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
