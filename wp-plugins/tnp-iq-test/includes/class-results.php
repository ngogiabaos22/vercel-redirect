<?php
defined( 'ABSPATH' ) || exit;

/**
 * Lưu kết quả mỗi lượt làm bài và bộ đếm theo ngày (trang quản trị: class-report.php).
 */
class TNP_IQ_Results {

	const DB_VERSION = '4';

	public static function table() {
		global $wpdb;
		return $wpdb->prefix . 'tnp_iq_results';
	}

	public static function stats_table() {
		global $wpdb;
		return $wpdb->prefix . 'tnp_iq_stats';
	}

	public static function init() {
		add_action( 'admin_init', array( __CLASS__, 'maybe_upgrade' ) );
		add_action( 'rest_api_init', array( __CLASS__, 'maybe_upgrade' ) ); // lưu kết quả qua REST trước khi admin kịp mở trang quản trị
		TNP_IQ_Report::init(); // trang Kết quả trong quản trị (class-report.php)
	}

	public static function install() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$charset = $wpdb->get_charset_collate();
		$table   = self::table();
		dbDelta( "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			created_at datetime NOT NULL,
			test_key varchar(100) NOT NULL DEFAULT '',
			test_type varchar(20) NOT NULL DEFAULT 'iq',
			code varchar(20) NOT NULL DEFAULT '',
			iq smallint(5) unsigned NOT NULL,
			correct smallint(5) unsigned NOT NULL,
			total smallint(5) unsigned NOT NULL,
			ratio decimal(5,4) NOT NULL,
			age tinyint(3) unsigned NOT NULL,
			duration int(10) unsigned NOT NULL,
			categories text NOT NULL,
			answers text NOT NULL,
			ip_hash char(32) NOT NULL,
			device varchar(10) NOT NULL DEFAULT '',
			page varchar(191) NOT NULL DEFAULT '',
			unlock_via varchar(10) NOT NULL DEFAULT '',
			qtimes text NULL,
			PRIMARY KEY  (id),
			KEY created_at (created_at),
			KEY age (age),
			KEY test_key (test_key)
		) {$charset};" );
		$stats = self::stats_table();
		dbDelta( "CREATE TABLE {$stats} (
			test_key varchar(100) NOT NULL DEFAULT '',
			day date NOT NULL,
			views int(10) unsigned NOT NULL DEFAULT 0,
			results int(10) unsigned NOT NULL DEFAULT 0,
			q1 int(10) unsigned NOT NULL DEFAULT 0,
			half int(10) unsigned NOT NULL DEFAULT 0,
			submits int(10) unsigned NOT NULL DEFAULT 0,
			PRIMARY KEY  (test_key,day)
		) {$charset};" );
		update_option( 'tnp_iq_db_version', self::DB_VERSION );
	}

	public static function maybe_upgrade() {
		if ( get_option( 'tnp_iq_db_version' ) !== self::DB_VERSION ) {
			self::install();
		}
	}

	public static function insert( array $row ) {
		global $wpdb;
		$wpdb->insert( self::table(), array(
			'created_at' => current_time( 'mysql' ),
			'test_key'   => $row['test_key'],
			'test_type'  => $row['test_type'] ?? 'iq',
			'code'       => $row['code'] ?? '',
			'iq'         => $row['iq'],
			'correct'    => $row['correct'],
			'total'      => $row['total'],
			'ratio'      => $row['ratio'],
			'age'        => $row['age'],
			'duration'   => $row['duration'],
			'categories' => wp_json_encode( $row['categories'] ),
			'answers'    => wp_json_encode( $row['answers'] ),
			'ip_hash'    => $row['ip_hash'],
			'device'     => $row['device'] ?? '',
			'page'       => $row['page'] ?? '',
			'unlock_via' => $row['unlock_via'] ?? '',
			'qtimes'     => wp_json_encode( $row['qtimes'] ?? array() ),
		) );
		return (int) $wpdb->insert_id;
	}

	/** Tăng bộ đếm theo ngày: $field = 'views' (xem đề) hoặc 'results' (xem kết quả IQ). */
	public static function bump( $test_key, $field ) {
		global $wpdb;
		$field = 'submit' === $field ? 'submits' : $field;
		if ( ! in_array( $field, array( 'views', 'results', 'q1', 'half', 'submits' ), true ) ) {
			return;
		}
		$wpdb->query( $wpdb->prepare(
			'INSERT INTO ' . self::stats_table() . " (test_key, day, {$field}) VALUES (%s, %s, 1) ON DUPLICATE KEY UPDATE {$field} = {$field} + 1",
			$test_key,
			current_time( 'Y-m-d' )
		) );
	}
}
