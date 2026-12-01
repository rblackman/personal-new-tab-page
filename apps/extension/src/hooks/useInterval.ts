import { useEffect, useRef } from "react";

/** Calls `callback` now and then every `delayMs`, always using the latest callback. */
export default function useInterval(callback: () => void, delayMs: number): void {
	const savedCallback = useRef(callback);
	useEffect(() => {
		savedCallback.current = callback;
	});

	useEffect(() => {
		function tick(): void {
			savedCallback.current();
		}

		tick();
		const id = window.setInterval(tick, delayMs);
		return () => {
			window.clearInterval(id);
		};
	}, [delayMs]);
}
