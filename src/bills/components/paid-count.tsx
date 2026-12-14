import { CheckIcon } from "lucide-react";

import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";

/** On a card with several transfers: "1 de 3 pagados", or a lime "Todo pagado". */
export const PaidCount = ({
	done,
	total,
	lang,
}: {
	done: number;
	total: number;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const isAllPaid = done === total;
	return (
		<span
			className={cn(
				"flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border-2 px-2 py-0.5 font-extrabold text-xs",
				isAllPaid
					? "border-foreground bg-accent-lime text-accent-ink"
					: "border-input text-muted-foreground",
			)}
		>
			{isAllPaid ? (
				<>
					<CheckIcon aria-hidden="true" className="size-3.5" strokeWidth={3} />
					{messages.bills.allPaid}
				</>
			) : (
				interpolate(messages.bills.paidCount, { done, total })
			)}
		</span>
	);
};
