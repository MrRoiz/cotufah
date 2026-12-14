import { CheckIcon } from "lucide-react";

import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

/** The "paid" toggle on a transfer. A settled bill keeps its marks; "undo" is the way back. */
export const PaidButton = ({
	isPaid,
	isLocked,
	label,
	lang,
	onClick,
}: {
	isPaid: boolean;
	isLocked: boolean;
	label: string;
	lang: Locale;
	onClick: () => void;
}) => {
	const messages = getMessages(lang);
	return (
		<button
			aria-label={label}
			aria-pressed={isPaid}
			className={cn(
				"flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border-2 px-2 font-bold text-sm disabled:opacity-70",
				isPaid
					? "border-foreground bg-accent-lime text-accent-ink"
					: "border-input",
			)}
			disabled={isLocked}
			onClick={onClick}
			type="button"
		>
			{isPaid ? (
				<CheckIcon aria-hidden="true" className="size-4" strokeWidth={3} />
			) : null}
			{isPaid ? messages.bills.paid : messages.bills.markPaid}
		</button>
	);
};
