import { ArrowUpToLineIcon, PlusIcon } from "lucide-react";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import type { Reason } from "@/bills/settlement";
import { reasonText } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { cn } from "@/lib/utils";

/** One limit or extra that moved a part: a cyan limit or a lime "+", the why, the amount. */
export const ReasonLine = ({
	bill,
	reason,
	lang,
}: {
	bill: Bill;
	reason: Reason;
	lang: Locale;
}) => {
	const isCap = reason.kind === "capOwn" || reason.kind === "capOthers";
	return (
		<li className="flex items-center gap-2 font-semibold text-muted-foreground text-sm">
			<span
				aria-hidden="true"
				className={cn(
					"flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-accent-ink",
					isCap ? "bg-accent-cyan" : "bg-accent-lime",
				)}
			>
				{isCap ? (
					<ArrowUpToLineIcon className="size-3" strokeWidth={3.5} />
				) : (
					<PlusIcon className="size-3" strokeWidth={3.5} />
				)}
			</span>
			<span className="min-w-0 flex-1">
				{reasonText({ bill, reason, lang })}
			</span>
			<span className="shrink-0 font-extrabold text-foreground tabular-nums">
				{reason.amount < 0 ? "−" : "+"}
				{billMoney(bill, lang)(Math.abs(reason.amount))}
			</span>
		</li>
	);
};
