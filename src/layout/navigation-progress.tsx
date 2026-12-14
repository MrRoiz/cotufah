import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

// Navigations faster than this never show the bar, so it cannot flicker.
const SHOW_DELAY_MS = 150;

type Phase = "hidden" | "loading" | "done";

/**
 * A thin bar across the top while a navigation loads. There is no real
 * percentage to show, so it eases towards the end and snaps full when the
 * next screen arrives.
 */
export const NavigationProgress = () => {
	const isLoading = useRouterState({ select: (state) => state.isLoading });
	const [phase, setPhase] = useState<Phase>("hidden");

	useEffect(() => {
		if (!isLoading) {
			setPhase((current) => (current === "loading" ? "done" : current));
			return;
		}

		const timer = window.setTimeout(() => setPhase("loading"), SHOW_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [isLoading]);

	if (phase === "hidden") {
		return null;
	}

	const isDone = phase === "done";
	const hideWhenFaded = () => {
		setPhase((current) => (current === "done" ? "hidden" : current));
	};

	return (
		<div
			aria-hidden="true"
			className={cn(
				"fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 h-1 origin-left bg-accent-lime",
				{
					"animate-navigation-done": isDone,
					"animate-navigation-grow": !isDone,
				},
			)}
			onAnimationEnd={isDone ? hideWhenFaded : undefined}
		/>
	);
};
