import type { AppProps } from 'next/app';
import Head from 'next/head';
import { Be_Vietnam_Pro } from 'next/font/google';
import '../styles/app.css';

const font = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600'], display: 'swap' });

export default function App({ Component, pageProps }: AppProps) {
	return (
		<div className={font.className}>
			<Head>
				<title>Sổ chi tiêu</title>
				<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
			</Head>
			<Component {...pageProps} />
		</div>
	);
}
