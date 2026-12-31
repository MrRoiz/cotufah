import type { ReactNode } from "react";

import type { Messages } from "@/i18n";
import { cn } from "@/lib/utils";

/** In viewBox units: the ring sits inside a 100×100 box, the track inside it. */
const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * A countdown drawn as a ring that empties clockwise, with the number in the
 * middle. Same millisecond source as `TimerBar`, so both drain identically.
 * It owns how a countdown looks when it is urgent or paused: the text inside
 * inherits the color, and a paused ring wears a sticker that says so.
 */
export const TimerRing = ({
	messages,
	remainingMs,
	totalMs,
	urgent = false,
	paused = false,
	className,
	children,
}: {
	messages: Messages;
	remainingMs: number;
	totalMs: number;
	urgent?: boolean;
	/** Wins over `urgent`: nothing is running out while the clock is stopped. */
	paused?: boolean;
	/** Sets the size (`size-40`); the drawing scales with it. */
	className?: string;
	children: ReactNode;
}) => {
	const fraction = Math.min(1, Math.max(0, remainingMs / totalMs));
	const offset = CIRCUMFERENCE * (1 - fraction);
	const isUrgent = urgent && !paused;
	const isCalm = !urgent && !paused;

	return (
		<div className={cn("relative", className)}>
			<svg
				aria-hidden="true"
				className="absolute inset-0 size-full -rotate-90"
				viewBox="0 0 100 100"
			>
				<circle
					className="fill-card stroke-foreground"
					cx="50"
					cy="50"
					r="48"
					strokeWidth="1.5"
				/>
				<circle
					className="fill-none stroke-muted"
					cx="50"
					cy="50"
					r={RADIUS}
					strokeWidth="8"
				/>
				<circle
					className={cn(
						"fill-none transition-[stroke-dashoffset] duration-100 ease-linear",
						{
							"stroke-muted-foreground": paused,
							"stroke-destructive": isUrgent,
							"stroke-accent-lime": isCalm,
						},
					)}
					cx="50"
					cy="50"
					r={RADIUS}
					strokeDasharray={CIRCUMFERENCE}
					strokeDashoffset={offset}
					strokeLinecap="round"
					strokeWidth="8"
				/>
			</svg>
			<div
				className={cn(
					"absolute inset-0 flex flex-col items-center justify-center",
					{
						"text-muted-foreground": paused,
						"text-destructive": isUrgent,
					},
				)}
			>
				{children}
			</div>
			{paused ? (
				// Laid over the ring, under the number, so pausing moves nothing.
				<span className="absolute top-[59%] left-1/2 -translate-x-1/2 -rotate-3 whitespace-nowrap rounded-full border-2 border-foreground bg-accent-cyan px-5 py-1.5 font-display font-extrabold text-3xl text-accent-ink uppercase leading-none shadow-sticker">
					{messages.spy.paused}
				</span>
			) : null}
		</div>
	);
};
