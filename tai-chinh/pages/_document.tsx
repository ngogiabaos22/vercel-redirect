import { Head, Html, Main, NextScript } from 'next/document';

export default function Document() {
	return (
		<Html lang="vi">
			<Head>
				<meta name="robots" content="noindex" />
				<meta name="theme-color" content="#0a4f66" />
				<link rel="icon" href="/icon.svg" type="image/svg+xml" />
			</Head>
			<body>
				<Main />
				<NextScript />
			</body>
		</Html>
	);
}
