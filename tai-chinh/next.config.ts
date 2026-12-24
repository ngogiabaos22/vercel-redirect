import type { NextConfig } from 'next';

const config: NextConfig = {
	reactStrictMode: true,
	poweredByHeader: false,
	// Thư mục này là một app độc lập, không dùng chung lockfile với app ở gốc repo.
	turbopack: { root: import.meta.dirname },
	async headers() {
		return [
			{
				source: '/:path*',
				headers: [
					// Mini App trên Telegram Web chạy trong iframe, ngoài ra không cho ai nhúng.
					{ key: 'Content-Security-Policy', value: "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org" },
					{ key: 'Referrer-Policy', value: 'no-referrer' },
					{ key: 'X-Content-Type-Options', value: 'nosniff' },
					{ key: 'X-Robots-Tag', value: 'noindex, nofollow' },
				],
			},
		];
	},
};

export default config;
