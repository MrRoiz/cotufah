import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The "paid" toggle on a transfer, drawn as a checkbox: a box with a faint ✓
 * that fills lime when ticked. The whole 44px square is the target; the card's
 * counter says what the ticks are. A settled bill keeps its marks; "undo" is
 * the way back.
 */
export const PaidButton = ({
	isPaid,
	isLocked,
	label,
	onClick,
}: {
	isPaid: boolean;
	isLocked: boolean;
	label: string;
	onClick: () => void;
}) => (
	<button
		aria-label={label}
		aria-pressed={isPaid}
		className="flex size-11 shrink-0 items-center justify-center disabled:opacity-70"
		disabled={isLocked}
		onClick={onClick}
		type="button"
	>
		<span
			aria-hidden="true"
			className={cn(
				"flex size-7 items-center justify-center rounded-[0.4rem] border-2 border-foreground",
				{
					"bg-accent-lime text-accent-ink": isPaid,
					"bg-card text-foreground/20": !isPaid,
				},
			)}
		>
			<CheckIcon className="size-5" strokeWidth={3.5} />
		</span>
	</button>
);
