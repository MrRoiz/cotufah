import { useEffect, useState } from "react";

/** Two taps must land close together; the armed action disarms itself. */
const CONFIRM_TIMEOUT_MS = 2500;

/**
 * Tap once to arm a destructive action, tap again to do it: a lighter
 * confirmation than a dialog, for things that are easy to make again.
 */
export const useArmedConfirm = () => {
	const [isArmed, setIsArmed] = useState(false);

	// A tap made seconds later must not confirm.
	useEffect(() => {
		if (!isArmed) {
			return;
		}
		const timer = setTimeout(() => setIsArmed(false), CONFIRM_TIMEOUT_MS);
		return () => clearTimeout(timer);
	}, [isArmed]);

	return {
		isArmed,
		arm: () => setIsArmed(true),
	};
};
