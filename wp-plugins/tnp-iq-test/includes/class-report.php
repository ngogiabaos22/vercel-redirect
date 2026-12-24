<?php
defined( 'ABSPATH' ) || exit;

/**
 * Trang "Kết quả" trong quản trị: Tổng quan, Lượt làm, Phân bố kết quả, Phân tích câu hỏi, Chuẩn IQ.
 * Bộ lọc chung: bài test, thiết bị, khoảng ngày (Hôm nay, Hôm qua, 7/30 ngày, Tất cả hoặc tự chọn theo lịch),
 * so sánh với kỳ trước, ẩn lượt làm quá nhanh. Xuất Excel theo đúng bộ lọc đang chọn.
 */
class TNP_IQ_Report {

	const PAGE = 'tnp-iq-results';
	const FAST = 2; // dưới 2 giây mỗi câu = làm quá nhanh (bấm bừa)

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'menu' ), 15 );
		add_action( 'admin_post_tnp_iq_export', array( __CLASS__, 'export' ) );
		add_action( 'admin_post_tnp_iq_clear', array( __CLASS__, 'clear' ) );
		add_action( 'admin_post_tnp_iq_delete', array( __CLASS__, 'delete' ) );
	}

	public static function menu() {
		add_submenu_page( 'edit.php?post_type=' . TNP_IQ_CPT, 'Kết quả làm bài', 'Kết quả', 'manage_options', self::PAGE, array( __CLASS__, 'render' ) );
		// Trang "Thống kê" cũ (ẩn khỏi menu): chuyển sang tab Tổng quan.
		$old = add_submenu_page( '', 'Thống kê', 'Thống kê', 'manage_options', 'tnp-iq-stats', '__return_null' );
		add_action( 'load-' . $old, array( __CLASS__, 'old_stats_page' ) );
	}

	/** Trang "Thống kê" cũ đã gộp vào tab Tổng quan. */
	public static function old_stats_page() {
		wp_safe_redirect( self::url( array( 'tab' => 'overview' ) ) );
		exit;
	}

	/* ---------- Bộ lọc ---------- */

	private static function ranges() {
		return array( 'today' => 'Hôm nay', 'yesterday' => 'Hôm qua', '7' => '7 ngày', '30' => '30 ngày', 'all' => 'Tất cả' );
	}

	private static function tabs() {
		return array( 'overview' => 'Tổng quan', 'attempts' => 'Lượt làm', 'dist' => 'Phân bố kết quả', 'questions' => 'Phân tích câu hỏi', 'norms' => 'Chuẩn IQ theo tuổi' );
	}

	private static function date_arg( $k ) {
		$v = sanitize_text_field( wp_unslash( $_GET[ $k ] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification
		return preg_match( '/^\d{4}-\d{2}-\d{2}$/', $v ) ? $v : '';
	}

	/** Bộ lọc đang chọn (đọc từ địa chỉ trang). */
	public static function filters() {
		// phpcs:disable WordPress.Security.NonceVerification
		$tab   = sanitize_key( $_GET['tab'] ?? 'overview' );
		$tab   = isset( self::tabs()[ $tab ] ) ? $tab : 'overview';
		$range = sanitize_key( $_GET['range'] ?? 'today' );
		$today = current_time( 'Y-m-d' );
		$from  = self::date_arg( 'from' );
		$to    = self::date_arg( 'to' );
		if ( 'custom' === $range && $from && $to ) {
			if ( $from > $to ) {
				list( $from, $to ) = array( $to, $from );
			}
		} else {
			$range = isset( self::ranges()[ $range ] ) ? $range : 'today';
			$to    = $today;
			switch ( $range ) {
				case 'today':
					$from = $today;
					break;
				case 'yesterday':
					$from = $to = gmdate( 'Y-m-d', strtotime( $today . ' -1 day' ) );
					break;
				case 'all':
					$from = '2000-01-01';
					break;
				default:
					$from = gmdate( 'Y-m-d', strtotime( $today . ' -' . ( (int) $range - 1 ) . ' days' ) );
			}
		}
		$days = (int) round( ( strtotime( $to ) - strtotime( $from ) ) / DAY_IN_SECONDS ) + 1;
		$test = isset( $_GET['test'] ) ? sanitize_text_field( wp_unslash( $_GET['test'] ) ) : 'all';
		$test = 'all' === $test ? null : ( '_iq' === $test ? '' : sanitize_title( $test ) );
		$fast = sanitize_key( $_GET['fast'] ?? ( 'attempts' === $tab ? 'show' : 'hide' ) );
		$f    = array(
			'tab'    => $tab,
			'range'  => $range,
			'from'   => $from,
			'to'     => $to,
			'days'   => $days,
			'test'   => $test,
			'device' => in_array( $_GET['device'] ?? '', array( 'mobile', 'desktop' ), true ) ? $_GET['device'] : '',
			'fast'   => in_array( $fast, array( 'hide', 'show', 'only' ), true ) ? $fast : 'hide',
			'cmp'    => ! empty( $_GET['cmp'] ) && 'all' !== $range,
			'via'    => in_array( $_GET['via'] ?? '', array( 'task', 'notask', 'none' ), true ) ? $_GET['via'] : '',
			's'      => strtoupper( sanitize_text_field( wp_unslash( $_GET['s'] ?? '' ) ) ),
			'view'   => absint( $_GET['view'] ?? 0 ),
			'paged'  => max( 1, absint( $_GET['paged'] ?? 1 ) ),
		);
		// phpcs:enable
		$f['prev_to']   = gmdate( 'Y-m-d', strtotime( $from . ' -1 day' ) );
		$f['prev_from'] = gmdate( 'Y-m-d', strtotime( $from . ' -' . $days . ' days' ) );
		return $f;
	}

	/** Tham số địa chỉ giữ bộ lọc hiện tại. */
	private static function query( $f, array $over = array() ) {
		$q = array(
			'tab'    => $f['tab'],
			'range'  => $f['range'],
			'test'   => null === $f['test'] ? 'all' : ( '' === $f['test'] ? '_iq' : $f['test'] ),
			'device' => $f['device'],
			'fast'   => $f['fast'],
			'cmp'    => $f['cmp'] ? 1 : '',
		);
		if ( 'custom' === $f['range'] ) {
			$q['from'] = $f['from'];
			$q['to']   = $f['to'];
		}
		return array_filter( array_merge( $q, $over ), function ( $v ) { return '' !== $v && null !== $v; } );
	}

	private static function url( array $args = array() ) {
		return add_query_arg( array_merge( array( 'post_type' => TNP_IQ_CPT, 'page' => self::PAGE ), $args ), admin_url( 'edit.php' ) );
	}

	/** Điều kiện SQL cho bảng kết quả. $prev = kỳ trước (so sánh). */
	private static function where( $f, $prev = false, $fast = null ) {
		global $wpdb;
		$from = $prev ? $f['prev_from'] : $f['from'];
		$to   = $prev ? $f['prev_to'] : $f['to'];
		$w    = $wpdb->prepare( 'created_at BETWEEN %s AND %s', $from . ' 00:00:00', $to . ' 23:59:59' );
		if ( null !== $f['test'] ) {
			$w .= $wpdb->prepare( ' AND test_key = %s', $f['test'] );
		}
		if ( $f['device'] ) {
			$w .= $wpdb->prepare( ' AND device = %s', $f['device'] );
		}
		$fast = $fast ?? $f['fast'];
		if ( 'hide' === $fast ) {
			$w .= ' AND (total = 0 OR duration >= total * ' . self::FAST . ')';
		} elseif ( 'only' === $fast ) {
			$w .= ' AND total > 0 AND duration < total * ' . self::FAST;
		}
		return $w;
	}

	private static function where_stats( $f, $prev = false ) {
		global $wpdb;
		$w = $wpdb->prepare( 'day BETWEEN %s AND %s', $prev ? $f['prev_from'] : $f['from'], $prev ? $f['prev_to'] : $f['to'] );
		if ( null !== $f['test'] ) {
			$w .= $wpdb->prepare( ' AND test_key = %s', $f['test'] );
		}
		return $w;
	}

	/** Danh sách bài test: khoá → tên. */
	private static function tests() {
		$tests = array( '' => TNP_IQ_Questions::test_name( '' ) );
		foreach ( get_terms( array( 'taxonomy' => TNP_IQ_Questions::TAX, 'hide_empty' => false ) ) as $t ) {
			$tests[ $t->slug ] = $t->name;
		}
		return $tests;
	}

	/* ---------- Tiện ích hiển thị ---------- */

	private static function dur( $s ) {
		$s = (int) round( (float) $s );
		return sprintf( '%d:%02d', floor( $s / 60 ), $s % 60 );
	}

	private static function num( $n, $dec = 0 ) {
		return number_format_i18n( (float) $n, $dec );
	}

	private static function pct( $a, $b ) {
		return $b > 0 ? round( $a / $b * 100 ) : 0;
	}

	/** Mức thay đổi so với kỳ trước: ▲ 12% / ▼ 5%. */
	private static function delta( $now, $before, $lower_is_better = false ) {
		if ( ! $before ) {
			return '';
		}
		$d = round( ( $now - $before ) / $before * 100 );
		if ( 0 == $d ) { // phpcs:ignore Universal.Operators.StrictComparisons
			return '<em class="tnp-r-delta">= kỳ trước</em>';
		}
		$good = $lower_is_better ? $d < 0 : $d > 0;
		return '<em class="tnp-r-delta ' . ( $good ? 'is-up' : 'is-down' ) . '">' . ( $d > 0 ? '▲ ' : '▼ ' ) . abs( $d ) . '%</em>';
	}

	/** Thanh ngang: nhãn – thanh – giá trị. */
	private static function hbar( $label, $value, $max, $text, $cls = '' ) {
		$w = $max > 0 ? max( $value > 0 ? 2 : 0, round( $value / $max * 100 ) ) : 0;
		return '<div class="tnp-r-hbar ' . esc_attr( $cls ) . '"><span>' . $label . '</span><i><b style="width:' . (int) $w . '%"></b></i><span>' . $text . '</span></div>';
	}

	/** Biểu đồ cột dọc: [nhãn => giá trị]. */
	private static function vbars( array $data, $hi = array(), $suffix = '' ) {
		$max = max( 1, max( $data ?: array( 0 ) ) );
		$h   = '<div class="tnp-r-vbars">';
		foreach ( $data as $label => $v ) {
			$h .= '<div class="tnp-r-vbar' . ( in_array( $label, $hi, true ) ? ' is-hi' : '' ) . '"><span>' . esc_html( self::num( $v ) . $suffix ) . '</span><b style="height:' . round( $v / $max * 100 ) . '%"></b><small>' . esc_html( $label ) . '</small></div>';
		}
		return $h . '</div>';
	}

	private static function card( $title, $sub, $body, $cls = '' ) {
		return '<section class="tnp-r-card ' . esc_attr( $cls ) . '"><h2>' . esc_html( $title ) . '</h2>' . ( $sub ? '<p class="tnp-r-sub">' . esc_html( $sub ) . '</p>' : '' ) . $body . '</section>';
	}

	private static function via_label( $v ) {
		return array( 'task' => 'Nhiệm vụ', 'notask' => 'Hết nhiệm vụ', '' => 'Không cần' )[ $v ] ?? $v;
	}

	/** Mô tả ngắn chi tiết theo nhóm của một lượt làm. */
	private static function cats_text( $r ) {
		$cats  = json_decode( $r->categories, true ) ?: array();
		$parts = array();
		foreach ( $cats as $k => $c ) {
			$parts[] = is_array( $c )
				? ( TNP_IQ_Questions::CATEGORIES[ $k ] ?? $k ) . ' ' . $c['correct'] . '/' . $c['total']
				: $k . ' ' . (int) $c . '%';
		}
		return implode( ' · ', $parts );
	}

	private static function result_text( $r ) {
		return 'iq' === $r->test_type ? 'IQ ' . (int) $r->iq : strtoupper( $r->test_type ) . ' ' . $r->code;
	}

	/* ---------- Trang ---------- */

	public static function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$f = self::filters();
		?>
		<div class="wrap tnp-iq-admin tnp-r">
			<h1 class="wp-heading-inline">Kết quả làm bài</h1>
			<a class="page-title-action" href="<?php echo esc_url( wp_nonce_url( add_query_arg( self::query( $f, array( 'action' => 'tnp_iq_export' ) ), admin_url( 'admin-post.php' ) ), 'tnp_iq_export' ) ); ?>">Xuất Excel</a>
			<hr class="wp-header-end">
			<?php if ( isset( $_GET['cleared'] ) ) : // phpcs:ignore WordPress.Security.NonceVerification ?>
				<div class="notice notice-success is-dismissible"><p>Đã xoá kết quả.</p></div>
			<?php endif; ?>
			<nav class="nav-tab-wrapper">
				<?php foreach ( self::tabs() as $k => $label ) : ?>
					<a class="nav-tab<?php echo $k === $f['tab'] ? ' nav-tab-active' : ''; ?>" href="<?php echo esc_url( self::url( self::query( $f, array( 'tab' => $k, 'fast' => '' ) ) ) ); ?>"><?php echo esc_html( $label ); ?></a>
				<?php endforeach; ?>
			</nav>
			<?php
			if ( 'norms' !== $f['tab'] ) {
				self::filter_bar( $f );
			}
			call_user_func( array( __CLASS__, 'tab_' . $f['tab'] ), $f );
			?>
		</div>
		<?php
	}

	private static function filter_bar( $f ) {
		$q    = self::query( $f );
		$test = $q['test'];
		?>
		<form class="tnp-r-filters" method="get" action="<?php echo esc_url( admin_url( 'edit.php' ) ); ?>">
			<input type="hidden" name="post_type" value="<?php echo esc_attr( TNP_IQ_CPT ); ?>">
			<input type="hidden" name="page" value="<?php echo esc_attr( self::PAGE ); ?>">
			<input type="hidden" name="tab" value="<?php echo esc_attr( $f['tab'] ); ?>">
			<input type="hidden" name="range" value="<?php echo esc_attr( $f['range'] ); ?>">
			<?php if ( 'custom' === $f['range'] ) : ?>
				<input type="hidden" name="from" value="<?php echo esc_attr( $f['from'] ); ?>"><input type="hidden" name="to" value="<?php echo esc_attr( $f['to'] ); ?>">
			<?php endif; ?>
			<label>Bài test
				<select name="test" onchange="this.form.submit()">
					<option value="all">Tất cả bài test</option>
					<?php foreach ( self::tests() as $k => $name ) : ?>
						<?php $v = '' === $k ? '_iq' : $k; ?>
						<option value="<?php echo esc_attr( $v ); ?>"<?php selected( $test, $v ); ?>><?php echo esc_html( $name ); ?></option>
					<?php endforeach; ?>
				</select>
			</label>
			<label>Thiết bị
				<select name="device" onchange="this.form.submit()">
					<option value="">Tất cả</option>
					<option value="mobile"<?php selected( $f['device'], 'mobile' ); ?>>Điện thoại</option>
					<option value="desktop"<?php selected( $f['device'], 'desktop' ); ?>>Máy tính</option>
				</select>
			</label>
			<div class="tnp-r-range">
				<span class="tnp-r-lbl">Khoảng ngày</span>
				<div class="tnp-r-seg">
					<?php foreach ( array( 'today', 'yesterday', '7', '30' ) as $k ) : ?>
						<a class="<?php echo $k === $f['range'] ? 'is-on' : ''; ?>" href="<?php echo esc_url( self::url( self::query( $f, array( 'range' => $k, 'from' => '', 'to' => '' ) ) ) ); ?>"><?php echo esc_html( self::ranges()[ $k ] ); ?></a>
					<?php endforeach; ?>
					<details class="tnp-r-cal<?php echo in_array( $f['range'], array( 'custom', 'all' ), true ) ? ' is-on' : ''; ?>">
						<summary><span class="dashicons dashicons-calendar-alt" aria-hidden="true"></span><?php echo esc_html( 'all' === $f['range'] ? 'Tất cả' : mysql2date( 'd/m/Y', $f['from'] ) . ' – ' . mysql2date( 'd/m/Y', $f['to'] ) ); ?></summary>
						<div class="tnp-r-pop">
							<div class="tnp-r-presets">
								<?php foreach ( self::ranges() as $k => $label ) : ?>
									<a class="<?php echo $k === $f['range'] ? 'is-on' : ''; ?>" href="<?php echo esc_url( self::url( self::query( $f, array( 'range' => $k, 'from' => '', 'to' => '' ) ) ) ); ?>"><?php echo esc_html( $label ); ?></a>
								<?php endforeach; ?>
								<a href="<?php echo esc_url( self::url( self::query( $f, array( 'range' => 'custom', 'from' => gmdate( 'Y-m-01', strtotime( current_time( 'Y-m-d' ) ) ), 'to' => current_time( 'Y-m-d' ) ) ) ) ); ?>">Tháng này</a>
							</div>
							<div class="tnp-r-dates">
								<label>Từ ngày <input type="date" name="from" value="<?php echo esc_attr( $f['from'] > '2000-01-01' ? $f['from'] : '' ); ?>" max="<?php echo esc_attr( current_time( 'Y-m-d' ) ); ?>"></label>
								<label>Đến ngày <input type="date" name="to" value="<?php echo esc_attr( $f['to'] ); ?>" max="<?php echo esc_attr( current_time( 'Y-m-d' ) ); ?>"></label>
								<label class="tnp-r-check"><input type="checkbox" name="cmp" value="1"<?php checked( $f['cmp'] ); ?>> So sánh với kỳ trước (cùng số ngày)</label>
								<button class="button button-primary" name="range" value="custom">Áp dụng</button>
							</div>
						</div>
					</details>
				</div>
			</div>
			<?php if ( 'attempts' === $f['tab'] ) : ?>
				<label>Mở kết quả
					<select name="via" onchange="this.form.submit()">
						<option value="">Tất cả</option>
						<option value="task"<?php selected( $f['via'], 'task' ); ?>>Nhiệm vụ</option>
						<option value="notask"<?php selected( $f['via'], 'notask' ); ?>>Hết nhiệm vụ</option>
						<option value="none"<?php selected( $f['via'], 'none' ); ?>>Không cần nhiệm vụ</option>
					</select>
				</label>
				<label>Tìm kết quả <input type="search" name="s" value="<?php echo esc_attr( $f['s'] ); ?>" placeholder="vd INFP, 104"></label>
			<?php endif; ?>
			<label>Lượt làm quá nhanh
				<select name="fast" onchange="this.form.submit()">
					<option value="hide"<?php selected( $f['fast'], 'hide' ); ?>>Ẩn khỏi số liệu</option>
					<option value="show"<?php selected( $f['fast'], 'show' ); ?>>Tính cả</option>
					<option value="only"<?php selected( $f['fast'], 'only' ); ?>>Chỉ xem lượt này</option>
				</select>
			</label>
			<?php if ( 'custom' !== $f['range'] && 'all' !== $f['range'] ) : ?>
				<label class="tnp-r-check"><input type="checkbox" name="cmp" value="1"<?php checked( $f['cmp'] ); ?> onchange="this.form.submit()"> So sánh kỳ trước</label>
			<?php endif; ?>
			<noscript><button class="button">Lọc</button></noscript>
		</form>
		<?php
	}

	/* ---------- Tab Tổng quan ---------- */

	private static function kpis( $f, $prev = false ) {
		global $wpdb;
		$t = TNP_IQ_Results::table();
		$w = self::where( $f, $prev );
		$k = $wpdb->get_row( "SELECT COUNT(*) n, AVG(duration) dur, AVG(CASE WHEN total > 0 THEN duration / total END) perq, SUM(unlock_via = 'task') task, SUM(unlock_via = 'notask') notask FROM {$t} WHERE {$w}" ); // phpcs:ignore WordPress.DB.PreparedSQL
		$s = $wpdb->get_row( 'SELECT SUM(views) views, SUM(q1) q1, SUM(half) half, SUM(submits) submits, SUM(results) results FROM ' . TNP_IQ_Results::stats_table() . ' WHERE ' . self::where_stats( $f, $prev ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		$fast = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$t} WHERE " . self::where( $f, $prev, 'only' ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		$n    = (int) $k->n;
		$med  = $n ? (float) $wpdb->get_var( $wpdb->prepare( "SELECT duration FROM {$t} WHERE {$w} ORDER BY duration LIMIT 1 OFFSET %d", (int) floor( ( $n - 1 ) / 2 ) ) ) : 0; // phpcs:ignore WordPress.DB.PreparedSQL
		return array(
			'n'       => $n,
			'dur'     => (float) $k->dur,
			'med'     => $med,
			'perq'    => (float) $k->perq,
			'task'    => (int) $k->task,
			'notask'  => (int) $k->notask,
			'fast'    => $fast,
			'views'   => (int) $s->views,
			'q1'      => (int) $s->q1,
			'half'    => (int) $s->half,
			'submits' => (int) $s->submits,
			'results' => (int) $s->results,
		);
	}

	/** Cảnh báo tự động ở đầu tab Tổng quan. */
	private static function alerts() {
		global $wpdb;
		$out = array();
		$day = gmdate( 'Y-m-d', strtotime( current_time( 'mysql' ) . ' -1 day' ) );
		foreach ( self::tests() as $key => $name ) {
			$task = TNP_IQ_Tests::task_of( (string) $key );
			if ( ! $task ) {
				continue;
			}
			$sub = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT SUM(submits) FROM ' . TNP_IQ_Results::stats_table() . ' WHERE test_key = %s AND day >= %s', $key, $day ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			$ok  = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . TNP_IQ_Results::table() . " WHERE test_key = %s AND created_at >= %s AND unlock_via = 'task'", $key, $day . ' 00:00:00' ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			if ( $sub >= 5 && 0 === $ok ) {
				$out[] = sprintf( '<strong>%s</strong>: %d lượt bấm nộp bài từ hôm qua nhưng chưa lượt nào mở kết quả bằng mã nhiệm vụ. Kiểm tra nhiệm vụ tag <code>%s</code> trên Traffic Hila.', esc_html( $name ), $sub, esc_html( $task['tag'] ) );
			}
		}
		return $out;
	}

	private static function tab_overview( $f ) {
		global $wpdb;
		$t   = TNP_IQ_Results::table();
		$w   = self::where( $f );
		$k   = self::kpis( $f );
		$p   = $f['cmp'] ? self::kpis( $f, true ) : null;
		$d   = function ( $key, $low = false ) use ( $k, $p ) {
			return $p ? self::delta( $k[ $key ], $p[ $key ], $low ) : '';
		};

		foreach ( self::alerts() as $a ) {
			echo '<div class="notice notice-warning inline"><p>' . $a . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput -- đã escape trong alerts().
		}

		$opened = $k['task'] + $k['notask'];
		$tiles  = array(
			array( self::num( $k['views'] ), 'Lượt xem đề', 'bấm bắt đầu làm bài', $d( 'views' ) ),
			array( self::num( $k['n'] ), 'Lượt xem kết quả', ( $k['views'] ? self::pct( $k['n'], $k['views'] ) . '% số lượt xem đề' : '' ), $d( 'n' ) ),
			array( $k['n'] ? self::dur( $k['dur'] ) : '–', 'Thời gian trung bình', $k['n'] ? 'trung vị ' . self::dur( $k['med'] ) : '', $d( 'dur' ) ),
			array( $k['n'] ? self::num( $k['perq'], 1 ) . ' giây' : '–', 'Trung bình mỗi câu', '', $d( 'perq' ) ),
			array( self::num( $k['fast'] ), 'Làm quá nhanh', 'dưới ' . self::FAST . ' giây/câu' . ( 'hide' === $f['fast'] ? ' · đã ẩn khỏi số liệu' : '' ), '' ),
			array( $opened ? $k['task'] . ' / ' . $k['notask'] : '–', 'Qua nhiệm vụ / hết NV', $opened ? self::pct( $k['task'], $opened ) . '% mở bằng mã' : 'bài có bật nhiệm vụ', '' ),
		);
		echo '<div class="tnp-r-kpis">';
		foreach ( $tiles as $x ) {
			echo '<div><span>' . esc_html( $x[1] ) . '</span><b>' . esc_html( $x[0] ) . '</b><small>' . esc_html( $x[2] ) . ' ' . $x[3] . '</small></div>'; // phpcs:ignore WordPress.Security.EscapeOutput
		}
		echo '</div>';

		// Phễu hoàn thành.
		$steps = array( 'views' => 'Xem đề', 'q1' => 'Trả lời câu 1', 'half' => 'Làm được nửa bài', 'submits' => 'Bấm nộp bài', 'results' => 'Mở kết quả' );
		$fun   = '';
		foreach ( $steps as $key => $label ) {
			$fun .= self::hbar( esc_html( $label ), $k[ $key ], $k['views'], '<b>' . self::num( $k[ $key ] ) . '</b> · ' . self::pct( $k[ $key ], $k['views'] ) . '%' );
		}
		$fun .= '<p class="tnp-r-note">Các mốc “Trả lời câu 1”, “Nửa bài”, “Bấm nộp” được ghi từ bản 3.0 trở đi. Thiết bị không áp dụng cho phễu.</p>';

		// Phân bố thời gian làm bài.
		$buckets = array( '< 2 phút' => 0, '2–5' => 0, '5–10' => 0, '10–15' => 0, '15–20' => 0, '> 20 phút' => 0 );
		foreach ( $wpdb->get_col( "SELECT duration FROM {$t} WHERE {$w}" ) as $s ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$m = $s / 60;
			$buckets[ $m < 2 ? '< 2 phút' : ( $m < 5 ? '2–5' : ( $m < 10 ? '5–10' : ( $m < 15 ? '10–15' : ( $m < 20 ? '15–20' : '> 20 phút' ) ) ) ) ]++;
		}

		echo '<div class="tnp-r-grid2">';
		echo self::card( 'Phễu hoàn thành', 'Người dùng rời bài ở bước nào', $fun ); // phpcs:ignore WordPress.Security.EscapeOutput
		echo self::card( 'Phân bố thời gian làm bài', 'Số lượt theo tổng thời gian (phút)', self::vbars( $buckets ) ); // phpcs:ignore WordPress.Security.EscapeOutput
		echo '</div>';

		// Theo từng bài test.
		$rows  = $wpdb->get_results( "SELECT test_key, test_type, COUNT(*) n, AVG(duration) dur, AVG(CASE WHEN total > 0 THEN duration / total END) perq, AVG(CASE WHEN test_type = 'iq' THEN iq END) iq FROM {$t} WHERE {$w} GROUP BY test_key, test_type", OBJECT_K ); // phpcs:ignore WordPress.DB.PreparedSQL
		$views = $wpdb->get_results( 'SELECT test_key, SUM(views) views FROM ' . TNP_IQ_Results::stats_table() . ' WHERE ' . self::where_stats( $f ) . ' GROUP BY test_key', OBJECT_K ); // phpcs:ignore WordPress.DB.PreparedSQL
		$top   = array();
		foreach ( $wpdb->get_results( "SELECT test_key, code, COUNT(*) c FROM {$t} WHERE {$w} AND test_type NOT IN ('iq','eq','aq') GROUP BY test_key, code ORDER BY c DESC" ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$top[ $r->test_key ] = $top[ $r->test_key ] ?? $r->code . ' (' . (int) $r->c . ')';
		}
		$tb = '';
		foreach ( self::tests() as $key => $name ) {
			$r = $rows[ $key ] ?? null;
			$v = (int) ( $views[ $key ]->views ?? 0 );
			if ( ! $r && ! $v ) {
				continue;
			}
			$type = TNP_IQ_Tests::type_of( (string) $key );
			$best = '–';
			if ( $r && 'iq' === $type ) {
				$best = 'IQ TB ' . round( $r->iq );
			} elseif ( $r && in_array( $type, array( 'eq', 'aq' ), true ) ) {
				$best = strtoupper( $type ) . ' TB ' . round( $wpdb->get_var( $wpdb->prepare( "SELECT AVG(CAST(code AS UNSIGNED)) FROM {$t} WHERE {$w} AND test_key = %s", $key ) ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			} elseif ( isset( $top[ $key ] ) ) {
				$best = $top[ $key ];
			}
			$n   = $r ? (int) $r->n : 0;
			$tb .= '<tr><th scope="row"><a href="' . esc_url( self::url( self::query( $f, array( 'test' => '' === $key ? '_iq' : $key ) ) ) ) . '">' . esc_html( $name ) . '</a></th>' .
				'<td>' . esc_html( TNP_IQ_Tests::types()[ $type ]['short'] ) . '</td>' .
				'<td class="num">' . self::num( $v ) . '</td><td class="num">' . self::num( $n ) . '</td>' .
				'<td class="num">' . ( $v ? self::pct( $n, $v ) . '%' : '–' ) . '</td>' .
				'<td class="num">' . ( $n ? self::dur( $r->dur ) : '–' ) . '</td>' .
				'<td class="num">' . ( $n ? self::num( $r->perq, 1 ) . ' giây' : '–' ) . '</td>' .
				'<td>' . esc_html( $best ) . '</td></tr>';
		}
		$table = '<div class="tnp-r-scroll"><table class="widefat striped tnp-r-table"><thead><tr><th>Bài test</th><th>Loại</th><th class="num">Xem đề</th><th class="num">Xem kết quả</th><th class="num">Tỉ lệ hoàn thành</th><th class="num">Thời gian TB</th><th class="num">TB mỗi câu</th><th>Kết quả nổi bật</th></tr></thead><tbody>' . ( $tb ?: '<tr><td colspan="8">Chưa có lượt làm bài trong khoảng này.</td></tr>' ) . '</tbody></table></div>';
		echo self::card( 'Theo từng bài test', 'Bấm tên bài để lọc riêng bài đó', $table ); // phpcs:ignore WordPress.Security.EscapeOutput

		// Giờ trong ngày, thiết bị, trang mở bài.
		$hours = array_fill( 0, 24, 0 );
		foreach ( $wpdb->get_results( "SELECT HOUR(created_at) h, COUNT(*) c FROM {$t} WHERE {$w} GROUP BY h" ) as $r ) { // phpcs:ignore WordPress.DB.PreparedSQL
			$hours[ (int) $r->h ] = (int) $r->c;
		}
		$hb  = array();
		$max = max( $hours );
		foreach ( $hours as $h => $c ) {
			$hb[ $h . 'h' ] = $c;
		}
		$peak = $max ? array_keys( $hours, $max, true )[0] : null;

		$dev   = $wpdb->get_results( "SELECT device, COUNT(*) c, AVG(duration) dur FROM {$t} WHERE {$w} AND device <> '' GROUP BY device", OBJECT_K ); // phpcs:ignore WordPress.DB.PreparedSQL
		$dm    = (int) ( $dev['mobile']->c ?? 0 );
		$dd    = (int) ( $dev['desktop']->c ?? 0 );
		$devh  = $dm + $dd ? self::hbar( 'Điện thoại', $dm, $dm + $dd, '<b>' . $dm . '</b> · ' . self::pct( $dm, $dm + $dd ) . '% · TB ' . self::dur( $dev['mobile']->dur ?? 0 ) ) .
			self::hbar( 'Máy tính', $dd, $dm + $dd, '<b>' . $dd . '</b> · ' . self::pct( $dd, $dm + $dd ) . '% · TB ' . self::dur( $dev['desktop']->dur ?? 0 ), 'is-alt' ) : '<p class="tnp-r-note">Chưa có dữ liệu (ghi từ bản 3.0).</p>';
		$pages = $wpdb->get_results( "SELECT page, COUNT(*) c FROM {$t} WHERE {$w} AND page <> '' GROUP BY page ORDER BY c DESC LIMIT 6" ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( $pages ) {
			$devh .= '<h3>Trang mở bài test</h3>';
			foreach ( $pages as $pg ) {
				$devh .= self::hbar( '<code>' . esc_html( $pg->page ) . '</code>', $pg->c, $pages[0]->c, '<b>' . (int) $pg->c . '</b>' );
			}
		}

		echo '<div class="tnp-r-grid2">';
		echo self::card( 'Giờ làm bài trong ngày', null !== $peak ? 'Cao điểm lúc ' . $peak . 'h' : '', '<div class="tnp-r-hours">' . self::vbars( $hb ) . '</div>' ); // phpcs:ignore WordPress.Security.EscapeOutput
		echo self::card( 'Thiết bị và nguồn', 'Ai làm, làm ở đâu', $devh ); // phpcs:ignore WordPress.Security.EscapeOutput
		echo '</div>';

		// Theo ngày.
		$daily = $wpdb->get_results( 'SELECT day, SUM(views) views, SUM(q1) q1, SUM(submits) submits, SUM(results) results FROM ' . TNP_IQ_Results::stats_table() . ' WHERE ' . self::where_stats( $f ) . ' GROUP BY day ORDER BY day DESC LIMIT 62' ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( $daily ) {
			$tb = '';
			foreach ( $daily as $r ) {
				$tb .= '<tr><td>' . esc_html( mysql2date( 'd/m/Y', $r->day ) ) . '</td><td class="num">' . self::num( $r->views ) . '</td><td class="num">' . self::num( $r->q1 ) . '</td><td class="num">' . self::num( $r->submits ) . '</td><td class="num">' . self::num( $r->results ) . '</td><td class="num">' . ( $r->views ? self::pct( $r->results, $r->views ) . '%' : '–' ) . '</td></tr>';
			}
			echo self::card( 'Theo ngày', '', '<div class="tnp-r-scroll"><table class="widefat striped tnp-r-table"><thead><tr><th>Ngày</th><th class="num">Xem đề</th><th class="num">Trả lời câu 1</th><th class="num">Bấm nộp</th><th class="num">Xem kết quả</th><th class="num">Tỉ lệ hoàn thành</th></tr></thead><tbody>' . $tb . '</tbody></table></div>' ); // phpcs:ignore WordPress.Security.EscapeOutput
		}
	}

	/* ---------- Tab Lượt làm ---------- */

	private static function tab_attempts( $f ) {
		global $wpdb;
		$t = TNP_IQ_Results::table();
		$w = self::where( $f );
		if ( $f['via'] ) {
			$w .= $wpdb->prepare( ' AND unlock_via = %s', 'none' === $f['via'] ? '' : $f['via'] );
		}
		if ( '' !== $f['s'] ) {
			$w .= $wpdb->prepare( ' AND code LIKE %s', '%' . $wpdb->esc_like( preg_replace( '/^(IQ|EQ|AQ|MBTI|DISC|HOLLAND)\s*/', '', $f['s'] ) ) . '%' );
		}
		$per   = 50;
		$total = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$t} WHERE {$w}" ); // phpcs:ignore WordPress.DB.PreparedSQL
		$pages = max( 1, (int) ceil( $total / $per ) );
		$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$t} WHERE {$w} ORDER BY id DESC LIMIT %d OFFSET %d", $per, ( min( $f['paged'], $pages ) - 1 ) * $per ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		$names = self::tests();
		?>
		<p class="tnp-r-count"><?php echo esc_html( self::num( $total ) ); ?> lượt · trang <?php echo (int) min( $f['paged'], $pages ); ?>/<?php echo (int) $pages; ?></p>
		<div class="tnp-r-split<?php echo $f['view'] ? ' has-detail' : ''; ?>">
			<div class="tnp-r-scroll tnp-r-main">
				<table class="widefat striped tnp-r-table tnp-r-rows">
					<thead><tr><th>#</th><th>Thời điểm</th><th>Bài test</th><th>Kết quả</th><th>Chi tiết</th><th class="num">Thời gian</th><th class="num">TB/câu</th><th>Thiết bị</th><th>Mở kết quả</th></tr></thead>
					<tbody>
					<?php if ( ! $rows ) : ?>
						<tr><td colspan="9">Không có lượt làm nào khớp bộ lọc.</td></tr>
					<?php endif; ?>
					<?php foreach ( $rows as $r ) : ?>
						<?php
						$perq = $r->total ? $r->duration / $r->total : 0;
						$link = self::url( self::query( $f, array( 'view' => $r->id, 'paged' => $f['paged'] > 1 ? $f['paged'] : '', 'via' => $f['via'], 's' => $f['s'] ) ) );
						?>
						<tr class="<?php echo (int) $r->id === $f['view'] ? 'is-sel' : ''; ?>">
							<td><a href="<?php echo esc_url( $link ); ?>"><?php echo (int) $r->id; ?></a></td>
							<td><?php echo esc_html( mysql2date( 'd/m/Y H:i', $r->created_at ) ); ?></td>
							<td><?php echo esc_html( $names[ $r->test_key ] ?? $r->test_key ); ?></td>
							<td><a href="<?php echo esc_url( $link ); ?>"><strong><?php echo esc_html( self::result_text( $r ) ); ?></strong></a></td>
							<td class="tnp-r-mut"><?php echo esc_html( ( 'iq' === $r->test_type ? $r->correct . '/' . $r->total . ' · ' . $r->age . ' tuổi · ' : '' ) . self::cats_text( $r ) ); ?></td>
							<td class="num"><?php echo esc_html( self::dur( $r->duration ) ); ?></td>
							<td class="num"><?php echo esc_html( self::num( $perq, 1 ) . 's' ); ?><?php echo $r->total && $perq < self::FAST ? ' <span class="tnp-r-badge">Quá nhanh</span>' : ''; ?></td>
							<td><?php echo esc_html( array( 'mobile' => 'Điện thoại', 'desktop' => 'Máy tính' )[ $r->device ] ?? '–' ); ?></td>
							<td><?php echo esc_html( self::via_label( $r->unlock_via ) ); ?></td>
						</tr>
					<?php endforeach; ?>
					</tbody>
				</table>
				<?php if ( $pages > 1 ) : ?>
					<div class="tablenav"><div class="tablenav-pages">
						<?php
						echo paginate_links( array( // phpcs:ignore WordPress.Security.EscapeOutput
							'base'    => add_query_arg( 'paged', '%#%', self::url( self::query( $f, array( 'via' => $f['via'], 's' => $f['s'] ) ) ) ),
							'format'  => '',
							'current' => min( $f['paged'], $pages ),
							'total'   => $pages,
						) );
						?>
					</div></div>
				<?php endif; ?>
			</div>
			<?php
			if ( $f['view'] ) {
				self::detail( $f );
			}
			?>
		</div>
		<?php
		self::clear_form( $f );
	}

	/** Khung chi tiết một lượt làm. */
	private static function detail( $f ) {
		global $wpdb;
		$r = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . TNP_IQ_Results::table() . ' WHERE id = %d', $f['view'] ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( ! $r ) {
			return;
		}
		$avg   = (float) $wpdb->get_var( $wpdb->prepare( 'SELECT AVG(duration) FROM ' . TNP_IQ_Results::table() . ' WHERE test_key = %s AND (total = 0 OR duration >= total * ' . self::FAST . ')', $r->test_key ) ); // phpcs:ignore WordPress.DB.PreparedSQL
		$times = json_decode( (string) $r->qtimes, true ) ?: array();
		$ans   = json_decode( (string) $r->answers, true ) ?: array();
		$close = self::url( self::query( $f, array( 'paged' => $f['paged'] > 1 ? $f['paged'] : '', 'via' => $f['via'], 's' => $f['s'] ) ) );
		?>
		<aside class="tnp-r-card tnp-r-detail">
			<a class="tnp-r-x" href="<?php echo esc_url( $close ); ?>" aria-label="Đóng chi tiết">×</a>
			<p class="tnp-r-sub">Lượt #<?php echo (int) $r->id; ?> · <?php echo esc_html( self::tests()[ $r->test_key ] ?? $r->test_key ); ?> · <?php echo esc_html( mysql2date( 'd/m/Y H:i', $r->created_at ) ); ?></p>
			<h2><?php echo esc_html( self::result_text( $r ) ); ?><?php echo 'iq' === $r->test_type ? ' · ' . (int) $r->correct . '/' . (int) $r->total . ' câu đúng' : ''; ?></h2>
			<div class="tnp-r-mini">
				<div>Tổng<b><?php echo esc_html( self::dur( $r->duration ) ); ?></b></div>
				<div>TB/câu<b><?php echo esc_html( $r->total ? self::num( $r->duration / $r->total, 1 ) . ' giây' : '–' ); ?></b></div>
				<div>So với TB<b><?php echo $avg ? esc_html( ( $r->duration >= $avg ? 'chậm hơn ' : 'nhanh hơn ' ) . abs( round( ( $r->duration - $avg ) / $avg * 100 ) ) . '%' ) : '–'; ?></b></div>
			</div>
			<?php if ( $times ) : ?>
				<?php
				$correct = array();
				if ( 'iq' === $r->test_type ) {
					foreach ( array_keys( $times ) as $id ) {
						$correct[ $id ] = ( $ans[ $id ] ?? '' ) !== '' && ( $ans[ $id ] ?? '' ) === TNP_IQ_Questions::get( (int) $id )['correct'];
					}
				}
				$mx   = max( $times );
				$slow = array_search( $mx, $times ); // phpcs:ignore WordPress.PHP.StrictInArray
				$i    = 0;
				?>
				<h3>Thời gian từng câu</h3>
				<div class="tnp-r-qtimes">
					<?php foreach ( $times as $id => $sec ) : ?>
						<?php $i++; ?>
						<b class="<?php echo isset( $correct[ $id ] ) && ! $correct[ $id ] ? 'is-bad' : ''; ?>" style="height:<?php echo (int) max( 3, round( $sec / max( 1, $mx ) * 100 ) ); ?>%" title="<?php echo esc_attr( 'Câu ' . $i . ': ' . $sec . ' giây' ); ?>"></b>
					<?php endforeach; ?>
				</div>
				<p class="tnp-r-note">
					<?php if ( $correct ) : ?><span class="tnp-r-key"></span> Đúng <span class="tnp-r-key is-bad"></span> Sai · <?php endif; ?>
					Lâu nhất: câu <?php echo (int) ( array_search( $slow, array_keys( $times ) ) + 1 ); // phpcs:ignore WordPress.PHP.StrictInArray ?> (<?php echo esc_html( self::num( $mx, 0 ) ); ?> giây)
				</p>
			<?php else : ?>
				<p class="tnp-r-note">Không có thời gian từng câu (lượt làm trước bản 3.0, hoặc bài dạng dải câu).</p>
			<?php endif; ?>
			<?php
			$cats = json_decode( $r->categories, true ) ?: array();
			if ( $cats ) {
				echo '<h3>' . ( 'iq' === $r->test_type ? 'Theo nhóm năng lực' : 'Theo nhóm' ) . '</h3>';
				$dims = TNP_IQ_Tests::types()[ $r->test_type ]['dims'] ?? array();
				foreach ( $cats as $k => $c ) {
					if ( is_array( $c ) ) {
						echo self::hbar( esc_html( TNP_IQ_Questions::CATEGORIES[ $k ] ?? $k ), $c['correct'], $c['total'], (int) $c['correct'] . '/' . (int) $c['total'] ); // phpcs:ignore WordPress.Security.EscapeOutput
					} else {
						echo self::hbar( esc_html( $dims[ $k ] ?? $k ), (int) $c, 100, (int) $c . '%' ); // phpcs:ignore WordPress.Security.EscapeOutput
					}
				}
			}
			?>
			<dl class="tnp-r-dl">
				<?php if ( 'iq' === $r->test_type ) : ?><dt>Tuổi</dt><dd><?php echo (int) $r->age; ?></dd><?php endif; ?>
				<dt>Thiết bị</dt><dd><?php echo esc_html( array( 'mobile' => 'Điện thoại', 'desktop' => 'Máy tính' )[ $r->device ] ?? '–' ); ?></dd>
				<dt>Trang mở</dt><dd><?php echo $r->page ? '<code>' . esc_html( $r->page ) . '</code>' : '–'; ?></dd>
				<dt>Mở kết quả</dt><dd><?php echo esc_html( self::via_label( $r->unlock_via ) ); ?></dd>
				<dt>Đã trả lời</dt><dd><?php echo (int) count( array_filter( $ans ) ); ?>/<?php echo (int) $r->total; ?> câu</dd>
			</dl>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" onsubmit="return confirm('Xoá lượt làm này?');">
				<input type="hidden" name="action" value="tnp_iq_delete">
				<input type="hidden" name="id" value="<?php echo (int) $r->id; ?>">
				<input type="hidden" name="back" value="<?php echo esc_attr( $close ); ?>">
				<?php wp_nonce_field( 'tnp_iq_delete' ); ?>
				<button class="button button-link-delete">Xoá lượt này</button>
			</form>
		</aside>
		<?php
	}

	/* ---------- Tab Phân bố kết quả ---------- */

	private static function tab_dist( $f ) {
		global $wpdb;
		$t    = TNP_IQ_Results::table();
		$w    = self::where( $f );
		$keys = $wpdb->get_results( "SELECT test_key, test_type, COUNT(*) n FROM {$t} WHERE {$w} GROUP BY test_key, test_type ORDER BY n DESC" ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( ! $keys ) {
			echo '<p class="tnp-r-empty">Chưa có lượt làm bài trong khoảng này.</p>';
			return;
		}
		$names = self::tests();
		echo '<div class="tnp-r-grid2">';
		foreach ( $keys as $k ) {
			$rows  = $wpdb->get_results( $wpdb->prepare( "SELECT code, iq, categories FROM {$t} WHERE {$w} AND test_key = %s AND test_type = %s", $k->test_key, $k->test_type ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			$title = ( $names[ $k->test_key ] ?? $k->test_key ) . ' · ' . self::num( $k->n ) . ' lượt';
			$few   = $k->n < 30 ? '<p class="tnp-r-warn">Mới ' . (int) $k->n . ' lượt, chưa đủ để kết luận (nên có từ 30 lượt).</p>' : '';
			$fn    = 'dist_' . $k->test_type;
			$body  = method_exists( __CLASS__, $fn ) ? self::$fn( $rows ) : '';
			echo self::card( $title, TNP_IQ_Tests::types()[ $k->test_type ]['label'] ?? '', $body . $few, 'mbti' === $k->test_type ? 'is-wide' : '' ); // phpcs:ignore WordPress.Security.EscapeOutput
		}
		echo '</div>';
	}

	private static function count_codes( $rows ) {
		$c = array();
		foreach ( $rows as $r ) {
			$c[ $r->code ] = ( $c[ $r->code ] ?? 0 ) + 1;
		}
		arsort( $c );
		return $c;
	}

	/** Trung bình % từng nhóm (cột categories dạng khoá → %). */
	private static function avg_cats( $rows ) {
		$sum = array();
		$n   = array();
		foreach ( $rows as $r ) {
			foreach ( (array) json_decode( $r->categories, true ) as $k => $v ) {
				if ( is_numeric( $v ) ) {
					$sum[ $k ] = ( $sum[ $k ] ?? 0 ) + $v;
					$n[ $k ]   = ( $n[ $k ] ?? 0 ) + 1;
				}
			}
		}
		$out = array();
		foreach ( $sum as $k => $v ) {
			$out[ $k ] = round( $v / $n[ $k ] );
		}
		return $out;
	}

	private static function dist_mbti( $rows ) {
		$total  = count( $rows );
		$codes  = self::count_codes( $rows );
		$groups = array(
			'nt' => array( 'Nhà phân tích (NT)', array( 'INTJ', 'INTP', 'ENTJ', 'ENTP' ) ),
			'nf' => array( 'Nhà ngoại giao (NF)', array( 'INFJ', 'INFP', 'ENFJ', 'ENFP' ) ),
			'sj' => array( 'Người bảo vệ (SJ)', array( 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ' ) ),
			'sp' => array( 'Nhà khám phá (SP)', array( 'ISTP', 'ISFP', 'ESTP', 'ESFP' ) ),
		);
		$max  = max( 1, max( $codes ?: array( 0 ) ) );
		$grid = '<div><div class="tnp-r-mbti">';
		$leg  = '<div class="tnp-r-legend">';
		foreach ( $groups as $g => $x ) {
			$gn = 0;
			foreach ( $x[1] as $code ) {
				$c   = $codes[ $code ] ?? 0;
				$gn += $c;
				$grid .= '<div class="tnp-r-mt is-' . $g . '"><div><b>' . $code . '</b><span>' . self::pct( $c, $total ) . '%</span></div><i><b style="width:' . round( $c / $max * 100 ) . '%"></b></i><span>' . $c . ' lượt</span></div>';
			}
			$leg .= '<span class="is-' . $g . '"><i></i>' . esc_html( $x[0] ) . ' ' . self::pct( $gn, $total ) . '%</span>';
		}
		$grid .= '</div>' . $leg . '</div></div>';

		// 4 cặp: tỉ lệ người nghiêng về chữ bên trái (categories lưu % bên trái: E, S, T, J).
		$pairs = array( 'E' => array( 'E Hướng ngoại', 'I Hướng nội' ), 'S' => array( 'S Giác quan', 'N Trực giác' ), 'T' => array( 'T Lý trí', 'F Cảm xúc' ), 'J' => array( 'J Nguyên tắc', 'P Linh hoạt' ) );
		$lean  = array_fill_keys( array_keys( $pairs ), 0 );
		$n     = 0;
		foreach ( $rows as $r ) {
			$c = json_decode( $r->categories, true );
			if ( ! is_array( $c ) || ! isset( $c['E'] ) ) {
				continue;
			}
			$n++;
			foreach ( $pairs as $k => $x ) {
				$lean[ $k ] += ( (int) ( $c[ $k ] ?? 50 ) >= 50 ) ? 1 : 0;
			}
		}
		$axes = '<h3>4 cặp xu hướng</h3>';
		foreach ( $pairs as $k => $x ) {
			$p     = self::pct( $lean[ $k ], $n );
			$axes .= '<div class="tnp-r-axis"><div><span><b>' . $x[0] . '</b> ' . $p . '%</span><span>' . ( 100 - $p ) . '% <b>' . $x[1] . '</b></span></div><i><b style="width:' . $p . '%"></b></i></div>';
		}
		$axes .= '<p class="tnp-r-note">Tỉ lệ người nghiêng về mỗi phía. Cặp nào lệch quá 80/20 có thể do câu hỏi thiên lệch.</p>';
		return '<div class="tnp-r-two">' . $grid . '<div>' . $axes . '</div></div>';
	}

	private static function dist_iq( $rows ) {
		$bands = array( '< 85' => array( 0, 84, 15.9 ), '85–99' => array( 85, 99, 34.1 ), '100–114' => array( 100, 114, 34.1 ), '115–129' => array( 115, 129, 13.6 ), '≥ 130' => array( 130, 999, 2.3 ) );
		$total = count( $rows );
		$cnt   = array_fill_keys( array_keys( $bands ), 0 );
		foreach ( $rows as $r ) {
			foreach ( $bands as $k => $b ) {
				if ( $r->iq >= $b[0] && $r->iq <= $b[1] ) {
					$cnt[ $k ]++;
				}
			}
		}
		$h    = '<div class="tnp-r-vbars is-pair">';
		$warn = '';
		foreach ( $bands as $k => $b ) {
			$you = $total ? round( $cnt[ $k ] / $total * 100 ) : 0;
			$h  .= '<div class="tnp-r-vbar"><span>' . $you . '%</span><div><b style="height:' . min( 100, $you * 2 ) . '%"></b><b class="is-ref" style="height:' . min( 100, $b[2] * 2 ) . '%"></b></div><small>' . esc_html( $k ) . '</small></div>';
			if ( $total >= 30 && abs( $you - $b[2] ) >= 8 ) {
				$warn = '<p class="tnp-r-warn">Mức ' . esc_html( $k ) . ' lệch chuẩn ' . round( $you - $b[2] ) . ' điểm %: đề có thể quá dễ/khó hoặc cần chỉnh chuẩn tuổi (tab Chuẩn IQ).</p>';
			}
		}
		return $h . '</div><div class="tnp-r-legend"><span><i></i>Người dùng thật</span><span class="is-ref"><i></i>Phân bố chuẩn (lý thuyết)</span></div>' . $warn;
	}

	private static function levels_bars( $rows ) {
		$lv  = array( 'Rất cao (≥ 80)' => 80, 'Cao (65–79)' => 65, 'Trung bình (50–64)' => 50, 'Dưới TB (35–49)' => 35, 'Cần cải thiện (< 35)' => 0 );
		$cnt = array_fill_keys( array_keys( $lv ), 0 );
		foreach ( $rows as $r ) {
			foreach ( $lv as $k => $min ) {
				if ( (int) $r->code >= $min ) {
					$cnt[ $k ]++;
					break;
				}
			}
		}
		$h = '';
		foreach ( $cnt as $k => $c ) {
			$h .= self::hbar( esc_html( $k ), $c, max( $cnt ), '<b>' . $c . '</b> · ' . self::pct( $c, count( $rows ) ) . '%' );
		}
		return $h;
	}

	private static function dims_bars( $type, $rows, $cls = '' ) {
		$dims = TNP_IQ_Tests::types()[ $type ]['dims'];
		$avg  = self::avg_cats( $rows );
		$h    = '<h3>Điểm trung bình từng nhóm</h3>';
		foreach ( $dims as $k => $name ) {
			if ( isset( $avg[ $k ] ) ) {
				$h .= self::hbar( esc_html( $name ), $avg[ $k ], 100, $avg[ $k ] . '%', $cls );
			}
		}
		return $h;
	}

	private static function dist_eq( $rows ) {
		return self::levels_bars( $rows ) . self::dims_bars( 'eq', $rows, 'is-alt' );
	}

	private static function dist_aq( $rows ) {
		return self::levels_bars( $rows ) . self::dims_bars( 'aq', $rows, 'is-alt' );
	}

	private static function dist_disc( $rows ) {
		$dims = TNP_IQ_Tests::types()['disc']['dims'];
		$cnt  = array_fill_keys( array_keys( $dims ), 0 );
		foreach ( $rows as $r ) {
			$p = substr( (string) $r->code, 0, 1 );
			if ( isset( $cnt[ $p ] ) ) {
				$cnt[ $p ]++;
			}
		}
		$h = '<h3>Nhóm nổi trội</h3>';
		foreach ( $dims as $k => $name ) {
			$h .= self::hbar( esc_html( $name ), $cnt[ $k ], max( 1, max( $cnt ) ), '<b>' . $cnt[ $k ] . '</b> · ' . self::pct( $cnt[ $k ], count( $rows ) ) . '%', 'is-disc-' . $k );
		}
		return $h . self::dims_bars( 'disc', $rows );
	}

	private static function dist_holland( $rows ) {
		$h     = self::dims_bars( 'holland', $rows, 'is-alt' );
		$codes = array_slice( self::count_codes( $rows ), 0, 6, true );
		$h    .= '<h3>Mã 3 chữ hay gặp</h3><div class="tnp-r-chips">';
		foreach ( $codes as $c => $n ) {
			$h .= '<span>' . esc_html( $c ) . ' · ' . self::pct( $n, count( $rows ) ) . '%</span>';
		}
		return $h . '</div>';
	}

	/* ---------- Tab Phân tích câu hỏi ---------- */

	private static function tab_questions( $f ) {
		global $wpdb;
		if ( null === $f['test'] ) {
			echo '<p class="tnp-r-empty">Chọn một bài test ở ô “Bài test” phía trên để xem phân tích từng câu.</p>';
			return;
		}
		$type  = TNP_IQ_Tests::type_of( $f['test'] );
		$posts = TNP_IQ_Rest::questions( 0, 'fixed', $f['test'] );
		$rows  = $wpdb->get_results( 'SELECT answers, qtimes FROM ' . TNP_IQ_Results::table() . ' WHERE ' . self::where( $f ) . ' ORDER BY id DESC LIMIT 5000' ); // phpcs:ignore WordPress.DB.PreparedSQL
		if ( ! $posts || ! $rows ) {
			echo '<p class="tnp-r-empty">Chưa có dữ liệu cho bài này trong khoảng ngày đã chọn.</p>';
			return;
		}
		$st = array();
		foreach ( $rows as $r ) {
			$a = json_decode( $r->answers, true ) ?: array();
			$q = json_decode( (string) $r->qtimes, true ) ?: array();
			foreach ( $a as $id => $v ) {
				$s = &$st[ (int) $id ];
				$s['seen'] = ( $s['seen'] ?? 0 ) + 1;
				if ( '' === $v || null === $v ) {
					$s['blank'] = ( $s['blank'] ?? 0 ) + 1;
				}
				foreach ( array_filter( explode( ',', (string) $v ), 'strlen' ) as $k ) {
					if ( '=' === $k ) { // MBTI thang 5 mức: phân vân
						$s['mid'] = ( $s['mid'] ?? 0 ) + 1;
						continue;
					}
					$k              = preg_replace( '/:[12]$/', '', $k ); // "A:2" rất giống A, "A:1" hơi giống A
					$s['opt'][ $k ] = ( $s['opt'][ $k ] ?? 0 ) + 1;
				}
				if ( isset( $q[ $id ] ) ) {
					$s['t'][] = (float) $q[ $id ];
				}
				unset( $s );
			}
		}
		$tb = '';
		$i  = 0;
		foreach ( $posts as $p ) {
			$i++;
			$s = $st[ $p->ID ] ?? null;
			if ( ! $s ) {
				continue;
			}
			$q    = TNP_IQ_Questions::get( $p->ID );
			$ans  = $s['seen'] - ( $s['blank'] ?? 0 );
			$avgt = ! empty( $s['t'] ) ? array_sum( $s['t'] ) / count( $s['t'] ) : null;
			$opts = '<div class="tnp-r-opts">';
			$j    = 0;
			foreach ( $q['options'] as $k => $o ) {
				$c     = $s['opt'][ $k ] ?? 0;
				$good  = 'iq' === $type && $k === $q['correct'];
				$label = 'ABCDEFGH'[ $j++ ];
				$opts .= '<span class="' . ( $good ? 'is-ok' : '' ) . '" title="' . esc_attr( wp_strip_all_tags( $o['text'] ?? '' ) ) . '"><b>' . $label . '</b><i><em style="width:' . self::pct( $c, max( 1, $ans ) ) . '%"></em></i>' . self::pct( $c, max( 1, $ans ) ) . '%</span>';
			}
			if ( ! empty( $s['mid'] ) ) {
				$opts .= '<span title="Phân vân"><b>?</b><i><em style="width:' . self::pct( $s['mid'], max( 1, $ans ) ) . '%"></em></i>' . self::pct( $s['mid'], max( 1, $ans ) ) . '%</span>';
			}
			$opts .= '</div>';
			$ok    = 'iq' === $type ? self::pct( $s['opt'][ $q['correct'] ] ?? 0, $s['seen'] ) : null;
			$flag  = '';
			if ( null !== $ok && $s['seen'] >= 20 && $ok < 15 ) {
				$flag = '<span class="tnp-r-badge">Rất ít người đúng: kiểm tra đáp án</span>';
			} elseif ( null === $ok && $ans >= 20 && max( $s['opt'] ?? array( 0 ) ) / $ans >= 0.85 ) {
				$flag = '<span class="tnp-r-badge">Hầu hết chọn cùng 1 đáp án</span>';
			}
			$tb .= '<tr><td class="num">' . $i . '</td><td>' . esc_html( wp_trim_words( get_the_title( $p ), 18 ) ) . ' ' . $flag . '</td><td class="num">' . self::num( $s['seen'] ) . '</td>' .
				( 'iq' === $type ? '<td class="num"><b>' . $ok . '%</b></td>' : '' ) .
				'<td>' . $opts . '</td><td class="num">' . ( null !== $avgt ? self::num( $avgt, 1 ) . 's' : '–' ) . '</td><td class="num">' . self::pct( $s['blank'] ?? 0, $s['seen'] ) . '%</td></tr>';
		}
		$head = '<tr><th class="num">#</th><th>Câu hỏi</th><th class="num">Lượt</th>' . ( 'iq' === $type ? '<th class="num">Tỉ lệ đúng</th>' : '' ) . '<th>Tỉ lệ chọn từng đáp án' . ( 'iq' === $type ? ' (xanh = đáp án đúng)' : ( 'mbti' === $type ? ' (? = phân vân)' : '' ) ) . '</th><th class="num">Thời gian TB</th><th class="num">Bỏ trống</th></tr>';
		echo self::card( 'Phân tích từng câu · ' . count( $rows ) . ' lượt', 'Câu lâu + ít người đúng = câu khó thật. Câu lâu + nhiều người đúng = đề có thể khó hiểu, nên xem lại chữ/ảnh.', '<div class="tnp-r-scroll"><table class="widefat striped tnp-r-table tnp-r-qtable"><thead>' . $head . '</thead><tbody>' . $tb . '</tbody></table></div>' ); // phpcs:ignore WordPress.Security.EscapeOutput
	}

	/* ---------- Tab Chuẩn IQ theo tuổi ---------- */

	private static function tab_norms( $f ) {
		global $wpdb;
		$t    = TNP_IQ_Results::table();
		$rows = TNP_IQ_Settings::parse_norms( TNP_IQ_Settings::get( 'norms' ) ) ?: array();
		$tb   = '';
		foreach ( $rows as $r ) {
			$g   = $wpdb->get_row( $wpdb->prepare( "SELECT COUNT(*) n, AVG(ratio) m, AVG(ratio*ratio) m2 FROM {$t} WHERE test_type = 'iq' AND age BETWEEN %d AND %d AND duration >= total * " . self::FAST, $r[0], $r[1] ) ); // phpcs:ignore WordPress.DB.PreparedSQL
			$n   = (int) $g->n;
			$sd  = $n > 1 ? sqrt( max( 0, ( (float) $g->m2 - (float) $g->m * (float) $g->m ) * $n / ( $n - 1 ) ) ) : null;
			$tb .= '<tr><td>' . esc_html( $r[0] . '–' . $r[1] ) . '</td><td class="num">' . $n . '</td><td>' . esc_html( $r[2] . ', ' . $r[3] ) . '</td><td class="num">' . ( $n ? esc_html( number_format( (float) $g->m, 2 ) ) : '–' ) . '</td><td class="num">' . ( null !== $sd ? esc_html( number_format( $sd, 2 ) ) : '–' ) . '</td></tr>';
		}
		echo self::card( // phpcs:ignore WordPress.Security.EscapeOutput
			'Test IQ theo nhóm tuổi',
			'So sánh chuẩn đang dùng với dữ liệu thực tế (đã bỏ lượt làm quá nhanh). Khi một nhóm có khoảng 100 lượt trở lên, chép “Tỉ lệ TB thực tế” và “Độ lệch thực tế” vào ô Chuẩn theo độ tuổi ở trang Cài đặt.',
			'<table class="widefat striped tnp-r-table"><thead><tr><th>Nhóm tuổi</th><th class="num">Số lượt</th><th>Chuẩn đang dùng</th><th class="num">Tỉ lệ TB thực tế</th><th class="num">Độ lệch thực tế</th></tr></thead><tbody>' . $tb . '</tbody></table>'
		);
	}

	/* ---------- Xoá ---------- */

	private static function clear_form( $f ) {
		$names = self::tests();
		$label = null === $f['test'] ? 'Xoá toàn bộ kết quả và thống kê' : 'Xoá mọi kết quả của bài “' . ( $names[ $f['test'] ] ?? $f['test'] ) . '”';
		?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" onsubmit="return confirm('<?php echo esc_js( $label ); ?>? Không thể khôi phục.');" class="tnp-r-clear">
			<input type="hidden" name="action" value="tnp_iq_clear">
			<input type="hidden" name="test" value="<?php echo esc_attr( null === $f['test'] ? 'all' : ( '' === $f['test'] ? '_iq' : $f['test'] ) ); ?>">
			<?php wp_nonce_field( 'tnp_iq_clear' ); ?>
			<button class="button button-link-delete"><?php echo esc_html( $label ); ?></button>
		</form>
		<?php
	}

	public static function clear() {
		if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'tnp_iq_clear' ) ) {
			wp_die( 'Không có quyền.' );
		}
		global $wpdb;
		$test = sanitize_text_field( wp_unslash( $_POST['test'] ?? 'all' ) );
		if ( 'all' === $test ) {
			$wpdb->query( 'TRUNCATE TABLE ' . TNP_IQ_Results::table() ); // phpcs:ignore WordPress.DB.PreparedSQL
			$wpdb->query( 'TRUNCATE TABLE ' . TNP_IQ_Results::stats_table() ); // phpcs:ignore WordPress.DB.PreparedSQL
		} else {
			$key = '_iq' === $test ? '' : sanitize_title( $test );
			$wpdb->delete( TNP_IQ_Results::table(), array( 'test_key' => $key ) );
			$wpdb->delete( TNP_IQ_Results::stats_table(), array( 'test_key' => $key ) );
		}
		wp_safe_redirect( self::url( array( 'tab' => 'attempts', 'cleared' => 1 ) ) );
		exit;
	}

	public static function delete() {
		if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'tnp_iq_delete' ) ) {
			wp_die( 'Không có quyền.' );
		}
		global $wpdb;
		$wpdb->delete( TNP_IQ_Results::table(), array( 'id' => absint( $_POST['id'] ?? 0 ) ) );
		$back = esc_url_raw( wp_unslash( $_POST['back'] ?? '' ) );
		wp_safe_redirect( $back ? $back : self::url( array( 'tab' => 'attempts' ) ) );
		exit;
	}

	/* ---------- Xuất Excel (.xlsx) theo bộ lọc đang chọn ---------- */

	public static function export() {
		if ( ! current_user_can( 'manage_options' ) || ! check_admin_referer( 'tnp_iq_export' ) ) {
			wp_die( 'Không có quyền.' );
		}
		global $wpdb;
		$f     = self::filters();
		$names = self::tests();
		$w     = self::where( $f );
		if ( $f['via'] ) {
			$w .= $wpdb->prepare( ' AND unlock_via = %s', 'none' === $f['via'] ? '' : $f['via'] );
		}
		$rows = $wpdb->get_results( 'SELECT * FROM ' . TNP_IQ_Results::table() . " WHERE {$w} ORDER BY id DESC" ); // phpcs:ignore WordPress.DB.PreparedSQL

		$sheet = array( array( 'ID', 'Thời điểm', 'Bài test', 'Loại', 'Kết quả', 'Điểm IQ', 'Đúng / đã trả lời', 'Tổng câu', 'Tỉ lệ điểm', 'Tuổi', 'Thời gian (giây)', 'Giây mỗi câu', 'Làm quá nhanh', 'Thiết bị', 'Trang làm bài', 'Mở kết quả', 'Chi tiết theo nhóm' ) );
		foreach ( $rows as $r ) {
			$perq    = $r->total ? round( $r->duration / $r->total, 1 ) : 0;
			$sheet[] = array(
				(int) $r->id,
				mysql2date( 'd/m/Y H:i', $r->created_at ),
				$names[ $r->test_key ] ?? $r->test_key,
				strtoupper( $r->test_type ),
				self::result_text( $r ),
				'iq' === $r->test_type ? (int) $r->iq : '',
				(int) $r->correct,
				(int) $r->total,
				(float) $r->ratio,
				'iq' === $r->test_type ? (int) $r->age : '',
				(int) $r->duration,
				$perq,
				$r->total && $perq < self::FAST ? 'Có' : '',
				array( 'mobile' => 'Điện thoại', 'desktop' => 'Máy tính' )[ $r->device ] ?? '',
				$r->page,
				self::via_label( $r->unlock_via ),
				self::cats_text( $r ),
			);
		}

		// Trang 2: tổng hợp theo bài test.
		$sum = array( array( 'Bài test', 'Lượt xem đề', 'Lượt xem kết quả', 'Tỉ lệ hoàn thành (%)', 'Thời gian TB (giây)', 'Giây mỗi câu (TB)' ) );
		$agg = $wpdb->get_results( 'SELECT test_key, COUNT(*) n, AVG(duration) dur, AVG(CASE WHEN total > 0 THEN duration / total END) perq FROM ' . TNP_IQ_Results::table() . " WHERE {$w} GROUP BY test_key", OBJECT_K ); // phpcs:ignore WordPress.DB.PreparedSQL
		$vw  = $wpdb->get_results( 'SELECT test_key, SUM(views) v FROM ' . TNP_IQ_Results::stats_table() . ' WHERE ' . self::where_stats( $f ) . ' GROUP BY test_key', OBJECT_K ); // phpcs:ignore WordPress.DB.PreparedSQL
		foreach ( $names as $key => $name ) {
			$a = $agg[ $key ] ?? null;
			$v = (int) ( $vw[ $key ]->v ?? 0 );
			if ( $a || $v ) {
				$sum[] = array( $name, $v, $a ? (int) $a->n : 0, $v ? self::pct( $a ? $a->n : 0, $v ) : '', $a ? round( $a->dur ) : '', $a ? round( $a->perq, 1 ) : '' );
			}
		}

		$file = 'ket-qua-trac-nghiem-' . $f['from'] . '_' . $f['to'];
		$xlsx = class_exists( 'ZipArchive' ) ? self::xlsx( array( 'Lượt làm' => $sheet, 'Tổng hợp' => $sum ) ) : '';
		nocache_headers();
		if ( $xlsx ) {
			header( 'Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' );
			header( 'Content-Disposition: attachment; filename=' . $file . '.xlsx' );
			header( 'Content-Length: ' . strlen( $xlsx ) );
			echo $xlsx; // phpcs:ignore WordPress.Security.EscapeOutput
			exit;
		}
		// Máy chủ thiếu ZipArchive: xuất CSV (Excel vẫn mở được, có BOM để hiện đúng tiếng Việt).
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename=' . $file . '.csv' );
		$out = fopen( 'php://output', 'w' );
		fwrite( $out, "\xEF\xBB\xBF" );
		foreach ( $sheet as $row ) {
			fputcsv( $out, $row );
		}
		fclose( $out );
		exit;
	}

	/** Tạo tệp .xlsx tối giản (nhiều trang tính, dòng đầu in đậm và cố định). */
	public static function xlsx( array $sheets ) {
		$tmp = wp_tempnam( 'tnp-xlsx' );
		$zip = new ZipArchive();
		if ( true !== $zip->open( $tmp, ZipArchive::OVERWRITE ) ) {
			return '';
		}
		$x     = function ( $s ) {
			return htmlspecialchars( (string) $s, ENT_XML1 | ENT_QUOTES, 'UTF-8' );
		};
		$col   = function ( $i ) {
			$s = '';
			for ( $i++; $i > 0; $i = intdiv( $i - 1, 26 ) ) {
				$s = chr( 65 + ( $i - 1 ) % 26 ) . $s;
			}
			return $s;
		};
		$ct    = '';
		$wb    = '';
		$rels  = '';
		$n     = 0;
		foreach ( $sheets as $name => $rows ) {
			$n++;
			$data = '';
			foreach ( $rows as $ri => $row ) {
				$data .= '<row r="' . ( $ri + 1 ) . '">';
				foreach ( array_values( $row ) as $ci => $v ) {
					$ref = $col( $ci ) . ( $ri + 1 );
					$st  = 0 === $ri ? ' s="1"' : '';
					if ( is_int( $v ) || is_float( $v ) ) {
						$data .= '<c r="' . $ref . '"' . $st . '><v>' . $v . '</v></c>';
					} elseif ( '' !== $v && null !== $v ) {
						$data .= '<c r="' . $ref . '" t="inlineStr"' . $st . '><is><t xml:space="preserve">' . $x( $v ) . '</t></is></c>';
					}
				}
				$data .= '</row>';
			}
			$cols = '<cols>';
			foreach ( array_values( $rows[0] ?? array() ) as $ci => $h ) {
				$cols .= '<col min="' . ( $ci + 1 ) . '" max="' . ( $ci + 1 ) . '" width="' . max( 10, min( 45, mb_strlen( (string) $h ) + 4 ) ) . '" customWidth="1"/>';
			}
			$cols .= '</cols>';
			$zip->addFromString( "xl/worksheets/sheet{$n}.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' . $cols . '<sheetData>' . $data . '</sheetData></worksheet>' );
			$ct   .= '<Override PartName="/xl/worksheets/sheet' . $n . '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
			$wb   .= '<sheet name="' . $x( mb_substr( $name, 0, 31 ) ) . '" sheetId="' . $n . '" r:id="rId' . $n . '"/>';
			$rels .= '<Relationship Id="rId' . $n . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' . $n . '.xml"/>';
		}
		$rels .= '<Relationship Id="rId' . ( $n + 1 ) . '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
		$zip->addFromString( '[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' . $ct . '</Types>' );
		$zip->addFromString( '_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' );
		$zip->addFromString( 'xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' . $wb . '</sheets></workbook>' );
		$zip->addFromString( 'xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' . $rels . '</Relationships>' );
		$zip->addFromString( 'xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' );
		$zip->close();
		$out = (string) file_get_contents( $tmp ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		wp_delete_file( $tmp );
		return $out;
	}
}
