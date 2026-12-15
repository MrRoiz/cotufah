import { ArrowUpToLineIcon, PlusIcon } from "lucide-react";

import type { ReceiptReason } from "@/bills/receipt";
import { cn } from "@/lib/utils";

/** One limit or extra that moved a part: a cyan limit or a lime "+", the why, the amount. */
export const ReasonLine = ({ reason }: { reason: ReceiptReason }) => (
	<li className="flex items-center gap-2 font-semibold text-muted-foreground text-sm">
		<span
			aria-hidden="true"
			className={cn(
				"flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-foreground text-accent-ink",
				{ "bg-accent-cyan": reason.isCap, "bg-accent-lime": !reason.isCap },
			)}
		>
			{reason.isCap ? (
				<ArrowUpToLineIcon className="size-3" strokeWidth={3.5} />
			) : (
				<PlusIcon className="size-3" strokeWidth={3.5} />
			)}
		</span>
		<span className="min-w-0 flex-1">{reason.label}</span>
		<span className="shrink-0 font-extrabold text-foreground tabular-nums">
			{reason.amount}
		</span>
	</li>
);
