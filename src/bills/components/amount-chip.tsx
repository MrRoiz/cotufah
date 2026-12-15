import type { ReactNode } from "react";

/** An amount on a lime sticker: money someone gets back, or the one a receipt is about. */
export const AmountChip = ({ children }: { children: ReactNode }) => (
	<span className="whitespace-nowrap rounded-full border-2 border-foreground bg-accent-lime px-2 font-extrabold text-accent-ink">
		{children}
	</span>
);
