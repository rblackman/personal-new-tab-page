import Image from 'next/image';
import styles from './page.module.css';

export default async function Home() {
	return (
		<main className={styles.main}>
			<h1 className={styles.h1}>Tottenham API</h1>
			<Image className={styles.img} src="tottenham-hotspur.svg" alt="Spurs logo" width={97} height={200} />
		</main>
	);
}
