<?php
defined( 'ABSPATH' ) || exit;

/**
 * REST API:
 *  GET  /tnp-iq/v1/start   → danh sách câu hỏi (không có đáp án) + mã lượt làm có chữ ký
 *  POST /tnp-iq/v1/submit  → chấm điểm trên máy chủ, lưu kết quả, trả về IQ
 */
class TNP_IQ_Rest {

	const NS             = 'tnp-iq/v1';
	const RATE_PER_HOUR  = 30;
	const NO_TASK_PER_DAY = 20; // số lần mỗi IP được xem kết quả khi Traffic Hila báo hết nhiệm vụ

	public static function init() {
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
	}

	public static function routes() {
		register_rest_route( self::NS, '/start', array(
			'methods'             => 'GET',
			'callback'            => array( __CLASS__, 'start' ),
			'permission_callback' => '__return_true',
			'args'                => array(
				'count' => array( 'type' => 'integer', 'minimum' => 0, 'maximum' => 200 ),
				'test'  => array( 'type' => 'string' ),
				'time'  => array( 'type' => 'integer', 'minimum' => 0, 'maximum' => 180 ),
			),
		) );
		register_rest_route( self::NS, '/submit', array(
			'methods'             => 'POST',
			'callback'            => array( __CLASS__, 'submit' ),
			'permission_callback' => '__return_true',
			'args'                => array(
				'token'   => array( 'type' => 'string', 'required' => true ),
				'answers' => array( 'type' => 'object', 'required' => true ),
				'age'     => array( 'type' => 'integer', 'minimum' => 0, 'maximum' => 100 ), // bắt buộc với IQ (kiểm tra trong submit)
				'elapsed' => array( 'type' => 'integer', 'minimum' => 0 ),
				'task_code' => array( 'type' => 'string', 'maxLength' => 64 ), // mã nhiệm vụ (bài có yêu cầu nhiệm vụ)
				'no_task'   => array( 'type' => 'boolean', 'default' => false ), // Traffic Hila báo hết nhiệm vụ cho người này
				'page'      => array( 'type' => 'string', 'maxLength' => 2000 ), // trang người dùng đang làm bài
				'qtimes'    => array( 'type' => 'object' ), // số giây xem từng câu (chỉ để thống kê)
			),
		) );
		// Mốc làm bài cho phễu hoàn thành trong trang Kết quả: trả lời câu 1, được nửa bài, bấm nộp.
		register_rest_route( self::NS, '/event', array(
			'methods'             => 'POST',
			'callback'            => array( __CLASS__, 'event' ),
			'permission_callback' => '__return_true',
			'args'                => array(
				'token' => array( 'type' => 'string', 'required' => true ),
				'stage' => array( 'type' => 'string', 'required' => true, 'enum' => array( 'q1', 'half', 'submit' ) ),
			),
		) );
	}

	/** Ghi một mốc làm bài (mỗi lượt làm, mỗi mốc chỉ tính một lần). */
	public static function event( WP_REST_Request $req ) {
		$data = self::verify( $req['token'] );
		if ( ! $data || time() - (int) $data['t'] > 6 * HOUR_IN_SECONDS ) {
			return new WP_Error( 'tnp_iq_token', 'Lượt làm bài không hợp lệ.', array( 'status' => 400 ) );
		}
		$stage = (string) $req['stage'];
		$once  = 'tnp_iq_ev_' . md5( $req['token'] . $stage . self::ip_hash() );
		if ( ! get_transient( $once ) ) {
			set_transient( $once, 1, 6 * HOUR_IN_SECONDS );
			TNP_IQ_Results::bump( sanitize_title( (string) ( $data['k'] ?? '' ) ), $stage );
		}
		return rest_ensure_response( array( 'ok' => true ) );
	}

	/** Thông tin thêm lưu cùng kết quả để phân tích: thiết bị, trang làm bài, cách mở kết quả, giây từng câu. */
	private static function meta( $test, WP_REST_Request $req, array $ids ) {
		$via = '';
		if ( TNP_IQ_Tests::task_of( $test ) ) {
			$via = '' === (string) $req['task_code'] && $req['no_task'] ? 'notask' : 'task';
		}
		$times = array();
		foreach ( (array) $req['qtimes'] as $id => $sec ) {
			if ( in_array( (int) $id, array_map( 'intval', $ids ), true ) && is_numeric( $sec ) ) {
				$times[ (int) $id ] = round( min( 3600, max( 0, (float) $sec ) ), 1 );
			}
		}
		$path = wp_parse_url( esc_url_raw( (string) $req['page'] ), PHP_URL_PATH );
		return array(
			'device'     => wp_is_mobile() ? 'mobile' : 'desktop',
			'page'       => substr( (string) $path, 0, 190 ),
			'unlock_via' => $via,
			'qtimes'     => $times,
		);
	}

	/* ---------- Mã lượt làm (chống sửa danh sách câu / thời gian) ---------- */

	private static function sign( array $payload ) {
		$body = rtrim( strtr( base64_encode( wp_json_encode( $payload ) ), '+/', '-_' ), '=' );
		return $body . '.' . hash_hmac( 'sha256', $body, wp_salt( 'auth' ) . 'tnp-iq' );
	}

	private static function verify( $token ) {
		$parts = explode( '.', (string) $token );
		if ( 2 !== count( $parts ) || ! hash_equals( hash_hmac( 'sha256', $parts[0], wp_salt( 'auth' ) . 'tnp-iq' ), $parts[1] ) ) {
			return false;
		}
		$data = json_decode( base64_decode( strtr( $parts[0], '-_', '+/' ) ), true );
		return is_array( $data ) && isset( $data['ids'], $data['t'], $data['limit'] ) ? $data : false;
	}

	/** Thông tin nhiệm vụ gửi xuống trình duyệt khi bắt đầu làm bài (null = không yêu cầu). */
	private static function task_client( $test ) {
		$task = TNP_IQ_Tests::task_of( $test );
		if ( ! $task ) {
			return null;
		}
		$server = TNP_IQ_Settings::get( 'task_server' );
		return array(
			'tag'    => $task['tag'],
			'api'    => $server . '/wp-json/iats/v1',
			'script' => $server . '/wp-content/plugins/traffic-hila/assets/js/task-popup.js',
		);
	}

	/** IP người làm bài như máy chủ nhiệm vụ nhìn thấy (cùng thứ tự ưu tiên với Traffic Hila). */
	private static function client_ip() {
		foreach ( array( 'HTTP_CLIENT_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR' ) as $k ) {
			if ( ! empty( $_SERVER[ $k ] ) ) {
				return sanitize_text_field( wp_unslash( $_SERVER[ $k ] ) );
			}
		}
		return '';
	}

	/**
	 * true nếu được xem kết quả, WP_Error nếu còn thiếu/sai mã nhiệm vụ.
	 * Mã đúng mở khoá cho đúng lượt làm này (token) trong 6 giờ, nộp lại không cần mã mới.
	 * Máy chủ nhiệm vụ không phản hồi: không cho xem kết quả, người làm bài nhập lại mã sau.
	 */
	private static function check_task( $test, WP_REST_Request $req ) {
		if ( ! TNP_IQ_Tests::task_of( $test ) ) {
			return true;
		}
		$unlock = 'tnp_iq_unlock_' . md5( (string) $req['token'] );
		if ( get_transient( $unlock ) ) {
			return true;
		}
		$code = sanitize_text_field( (string) $req['task_code'] );
		if ( '' === $code && $req['no_task'] ) {
			// Traffic Hila báo hết nhiệm vụ cho người này (đã làm hết nhiệm vụ của tag hôm nay, hoặc nhiệm vụ đạt giới hạn):
			// cho xem kết quả để không bị kẹt. Giới hạn số lần mỗi IP mỗi ngày để hạn chế lạm dụng.
			$skip = 'tnp_iq_notask_' . self::ip_hash() . '_' . gmdate( 'Ymd' );
			$used = (int) get_transient( $skip );
			if ( $used >= self::NO_TASK_PER_DAY ) {
				return new WP_Error( 'tnp_task_required', 'Vui lòng làm nhiệm vụ và nhập mã để xem kết quả.', array( 'status' => 403 ) );
			}
			set_transient( $skip, $used + 1, DAY_IN_SECONDS );
			set_transient( $unlock, 1, 6 * HOUR_IN_SECONDS );
			return true;
		}
		if ( '' === $code ) {
			return new WP_Error( 'tnp_task_required', 'Vui lòng làm nhiệm vụ và nhập mã để xem kết quả.', array( 'status' => 403 ) );
		}
		$res = wp_remote_post( TNP_IQ_Settings::get( 'task_server' ) . '/wp-json/iats/v1/code/verify', array(
			'timeout' => 15,
			'body'    => array(
				'code'          => $code,
				'forwarded_ip'  => self::client_ip(),
				'forwarded_url' => esc_url_raw( (string) $req['page'] ),
				'forwarded_ua'  => sanitize_text_field( wp_unslash( $_SERVER['HTTP_USER_AGENT'] ?? '' ) ),
			),
		) );
		$status = is_wp_error( $res ) ? 0 : (int) wp_remote_retrieve_response_code( $res );
		$body   = is_wp_error( $res ) ? null : json_decode( wp_remote_retrieve_body( $res ), true );
		if ( ! is_array( $body ) || $status >= 500 || 0 === $status ) {
			return new WP_Error( 'tnp_task_down', 'Chưa kiểm tra được mã nhiệm vụ. Vui lòng thử lại sau ít phút.', array( 'status' => 503 ) );
		}
		if ( empty( $body['success'] ) ) {
			$msg = sanitize_text_field( (string) ( $body['message'] ?? '' ) );
			return new WP_Error( 'tnp_task_code', $msg ?: 'Mã nhiệm vụ không đúng. Vui lòng kiểm tra lại.', array( 'status' => 403 ) );
		}
		set_transient( $unlock, 1, 6 * HOUR_IN_SECONDS );
		return true;
	}

	private static function ip_hash() {
		$ip = sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ?? '' ) );
		return md5( $ip . wp_salt( 'nonce' ) );
	}

	/* ---------- Lấy đề ---------- */

	public static function questions( $count, $order, $test = '' ) {
		$args = array(
			'post_type'      => TNP_IQ_CPT,
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'orderby'        => array( 'menu_order' => 'ASC', 'ID' => 'ASC' ),
			'no_found_rows'  => true,
		);
		if ( '' !== $test ) {
			$args['tax_query'] = array( array( 'taxonomy' => TNP_IQ_Questions::TAX, 'field' => 'slug', 'terms' => $test ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
		} else {
			// Bài chung [tnp_iq_test]: chỉ câu IQ — bỏ câu thuộc các bài EQ, DISC, MBTI, Holland.
			$other = array();
			foreach ( get_terms( array( 'taxonomy' => TNP_IQ_Questions::TAX, 'hide_empty' => false ) ) as $t ) {
				if ( 'iq' !== TNP_IQ_Tests::type_of( $t->slug ) ) {
					$other[] = $t->term_id;
				}
			}
			if ( $other ) {
				$args['tax_query'] = array( array( 'taxonomy' => TNP_IQ_Questions::TAX, 'field' => 'term_id', 'terms' => $other, 'operator' => 'NOT IN' ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
			}
		}
		$posts = get_posts( $args );
		$posts = array_values( array_filter( $posts, function ( $p ) {
			return TNP_IQ_Questions::is_complete( TNP_IQ_Questions::get( $p->ID ) );
		} ) );

		if ( 'random' === $order ) {
			shuffle( $posts );
		}
		if ( $count > 0 ) {
			$posts = array_slice( $posts, 0, $count );
		}
		return $posts;
	}

	public static function start( WP_REST_Request $req ) {
		$test  = sanitize_title( (string) $req['test'] );
		$kind  = TNP_IQ_Tests::type_of( $test );
		$is_iq = 'iq' === $kind;
		// Số câu và thời gian tối đa trong Cài đặt chỉ áp dụng cho IQ; test tính cách mặc định dùng hết câu, không giới hạn giờ.
		$count = null !== $req['count'] ? (int) $req['count'] : ( $is_iq ? (int) TNP_IQ_Settings::get( 'question_count' ) : 0 );
		$time  = null !== $req['time'] ? (int) $req['time'] : ( $is_iq ? (int) TNP_IQ_Settings::get( 'time_limit' ) : 0 );
		$posts = self::questions( $count, TNP_IQ_Settings::get( 'order' ), $test );

		if ( ! $posts ) {
			return new WP_Error( 'tnp_iq_empty', 'Bài test chưa có câu hỏi nào. Vui lòng quay lại sau.', array( 'status' => 404 ) );
		}

		$ids = wp_list_pluck( $posts, 'ID' );
		TNP_IQ_Results::bump( $test, 'views' );
		return rest_ensure_response( array(
			'token'     => self::sign( array( 'ids' => $ids, 't' => time(), 'limit' => $time * 60, 'k' => $test ) ),
			'timeLimit' => $time * 60,
			'kind'      => $kind,
			'needsAge'  => $is_iq,
			'showTimer' => $is_iq || $time > 0,
			'task'      => self::task_client( $test ),
			'layout'    => TNP_IQ_Tests::layout_of( $test ),
			'multi'     => TNP_IQ_Tests::multi_of( $test ),
			'full'      => TNP_IQ_Tests::full_of( $test ),
			'questions' => self::maybe_shuffle( self::with_groups( array_map( array( 'TNP_IQ_Questions', 'public_data' ), $posts ), $kind ), TNP_IQ_Tests::shuffle_of( $test ) ),
		) );
	}

	/* ---------- Chấm điểm ---------- */

	public static function submit( WP_REST_Request $req ) {
		$data = self::verify( $req['token'] );
		if ( ! $data ) {
			return new WP_Error( 'tnp_iq_token', 'Lượt làm bài không hợp lệ hoặc đã hết hạn. Vui lòng làm lại.', array( 'status' => 400 ) );
		}
		if ( time() - (int) $data['t'] > 6 * HOUR_IN_SECONDS ) {
			return new WP_Error( 'tnp_iq_expired', 'Lượt làm bài đã hết hạn. Vui lòng làm lại.', array( 'status' => 400 ) );
		}

		$ip_hash = self::ip_hash();
		$rate    = 'tnp_iq_rate_' . $ip_hash;
		$used    = (int) get_transient( $rate );
		if ( $used >= self::RATE_PER_HOUR ) {
			return new WP_Error( 'tnp_iq_rate', 'Bạn đã nộp quá nhiều bài trong một giờ. Vui lòng thử lại sau.', array( 'status' => 429 ) );
		}

		$answers = (array) $req['answers'];
		$age     = (int) $req['age'];
		$test    = sanitize_title( (string) ( $data['k'] ?? '' ) );
		$kind    = TNP_IQ_Tests::type_of( $test );
		if ( 'iq' === $kind && ( $age < 5 || $age > 100 ) ) {
			return new WP_Error( 'tnp_iq_age', 'Vui lòng nhập tuổi từ 5 đến 100.', array( 'status' => 400 ) );
		}
		// Bài có yêu cầu nhiệm vụ: phải có mã nhiệm vụ hợp lệ mới chấm và trả kết quả.
		$task = self::check_task( $test, $req );
		if ( is_wp_error( $task ) ) {
			return $task;
		}

		$server  = max( 0, time() - (int) $data['t'] );
		$n       = count( $data['ids'] );
		// Thời gian làm phần câu hỏi do trình duyệt báo (không tính bước nhập tuổi), không vượt thời gian máy chủ đo được.
		$elapsed = null !== $req['elapsed'] ? (int) $req['elapsed'] : $server;
		$elapsed = min( $server, max( $elapsed, min( $server, $n * 3 ) ) );

		if ( 'iq' !== $kind ) {
			return self::submit_trait( $kind, $data, $answers, $test, $elapsed, $ip_hash, $rate, $used, self::meta( $test, $req, $data['ids'] ) );
		}

		$items  = array();
		$cats   = array();
		$stored = array();
		foreach ( $data['ids'] as $id ) {
			$id = (int) $id;
			$q  = TNP_IQ_Questions::get( $id );
			$your = isset( $answers[ $id ] ) && in_array( $answers[ $id ], TNP_IQ_Questions::KEYS, true ) ? $answers[ $id ] : '';
			$ok   = '' !== $your && $your === $q['correct'];

			$items[] = array( 'correct' => $ok, 'weight' => $q['difficulty'] );

			$c = $q['category'];
			if ( ! isset( $cats[ $c ] ) ) {
				$cats[ $c ] = array( 'correct' => 0, 'total' => 0 );
			}
			$cats[ $c ]['total']++;
			$cats[ $c ]['correct'] += $ok ? 1 : 0;

			$stored[ $id ] = $your;
		}

		$result = TNP_IQ_Scoring::score( $items, $age, $elapsed );

		TNP_IQ_Results::insert( array(
			'test_key'   => $test,
			'test_type'  => 'iq',
			'code'       => (string) $result['iq'],
			'iq'         => $result['iq'],
			'correct'    => $result['correct'],
			'total'      => $result['total'],
			'ratio'      => $result['ratio'],
			'age'        => $age,
			'duration'   => $elapsed,
			'categories' => $cats,
			'answers'    => $stored,
			'ip_hash'    => $ip_hash,
		) + self::meta( $test, $req, $data['ids'] ) );
		set_transient( $rate, $used + 1, HOUR_IN_SECONDS );
		TNP_IQ_Results::bump( $test, 'results' );

		$cat_out = array();
		foreach ( $cats as $k => $c ) {
			$cat_out[] = array( 'key' => $k, 'name' => TNP_IQ_Questions::CATEGORIES[ $k ] ?? $k ) + TNP_IQ_Scoring::category_analysis( $k, $c['correct'], $c['total'] );
		}

		$levels = array();
		foreach ( TNP_IQ_Scoring::levels() as $l ) {
			$levels[] = array( 'range' => $l['range'], 'name' => $l['name'], 'share' => $l['share'] );
		}

		// Không trả về số câu đúng, thời gian hay đáp án — trang kết quả chỉ hiện phần phân tích.
		return rest_ensure_response( array(
			'kind'       => 'iq',
			'iq'         => $result['iq'],
			'label'      => $result['label'],
			'percentile' => $result['percentile'],
			'categories' => $cat_out,
			'levels'     => $levels,
		) );
	}

	/** Chấm EQ / DISC / MBTI / Holland theo nhóm và điểm của đáp án đã chọn. */
	private static function submit_trait( $kind, $data, $answers, $test, $elapsed, $ip_hash, $rate, $used, $meta = array() ) {
		$picked = array();
		$stored = array();
		$multi  = TNP_IQ_Tests::multi_of( $test );
		$lvl    = 0;
		$mid    = false;
		foreach ( $data['ids'] as $id ) {
			$id   = (int) $id;
			$q    = TNP_IQ_Questions::get( $id );
			$raw  = $answers[ $id ] ?? '';
			if ( $multi ) { // chọn nhiều: danh sách đáp án hợp lệ, không trùng
				$your = array_values( array_unique( array_filter( array_map( 'strval', (array) $raw ), function ( $k ) use ( $q ) {
					return isset( $q['options'][ $k ] );
				} ) ) );
			} else {
				$raw  = is_array( $raw ) ? (string) reset( $raw ) : (string) $raw;
				// MBTI thang 5 mức: "A:2" rất giống, "A:1" hơi giống, "=" phân vân (đã trả lời, không cộng điểm).
				$lvl = 'mbti' === $kind && preg_match( '/^(.+):([12])$/', $raw, $m ) && isset( $q['options'][ $m[1] ] ) ? (int) $m[2] : 0;
				$mid = 'mbti' === $kind && '=' === $raw;
				$your = $lvl ? $m[1] : ( isset( $q['options'][ $raw ] ) ? $raw : '' );
			}
			$opts = array();
			foreach ( $q['options'] as $k => $o ) {
				$opts[ $k ] = array( 'dim' => $o['dim'], 'pts' => (float) $o['pts'] );
			}
			$picked[]      = array( 'options' => $opts, 'chosen' => $your, 'weight' => ! $multi && $lvl ? $lvl : 1 );
			$stored[ $id ] = is_array( $your ) ? implode( ',', $your ) : ( ! $multi && ( $lvl || $mid ) ? $raw : $your );
		}
		$result = TNP_IQ_Tests::score( $kind, $picked );
		$answered = count( array_filter( $stored ) );

		TNP_IQ_Results::insert( array(
			'test_key'   => $test,
			'test_type'  => $kind,
			'code'       => $result['code'],
			'iq'         => 0,
			'correct'    => $answered,
			'total'      => count( $stored ),
			'ratio'      => isset( $result['score'] ) ? $result['score'] / 100 : 0,
			'age'        => 0,
			'duration'   => $elapsed,
			'categories' => isset( $result['bars'] ) ? wp_list_pluck( $result['bars'], 'pct', 'key' ) : ( isset( $result['axes'] ) ? wp_list_pluck( wp_list_pluck( $result['axes'], 'left' ), 'pct', 'key' ) : array() ),
			'answers'    => $stored,
			'ip_hash'    => $ip_hash,
		) + $meta );
		set_transient( $rate, $used + 1, HOUR_IN_SECONDS );
		TNP_IQ_Results::bump( $test, 'results' );

		return rest_ensure_response( array( 'kind' => $kind ) + $result );
	}

	/** Bài Holland, DISC: gửi kèm nhóm (R, I, A, S, E, C / D, I, S, C) của từng đáp án để tô màu và biểu tượng. Bài khác giữ nguyên. */
	private static function with_groups( array $questions, $kind ) {
		if ( 'holland' !== $kind && 'disc' !== $kind ) {
			return $questions;
		}
		foreach ( $questions as &$q ) {
			$full = TNP_IQ_Questions::get( $q['id'] );
			foreach ( $q['options'] as &$o ) {
				$o['g'] = (string) ( $full['options'][ $o['key'] ]['dim'] ?? '' );
			}
			unset( $o );
		}
		unset( $q );
		return $questions;
	}

	/** Xáo trộn thứ tự đáp án (giữ nguyên khoá gốc để máy chủ chấm đúng). */
	private static function maybe_shuffle( array $questions, $on ) {
		if ( $on ) {
			foreach ( $questions as &$q ) {
				shuffle( $q['options'] );
			}
			unset( $q );
		}
		return $questions;
	}
}
