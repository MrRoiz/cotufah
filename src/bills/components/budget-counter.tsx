import type { ReactNode } from "react";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import type { Budget } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * The shared counter for when everyone in an expense has a limit: what they
 * can put in between them, what was spent, and what is missing or left. The
 * same block shows on the bill, in the expense sheet, in "Así quedan" and
 * wherever a limit is being typed.
 */
export const BudgetCounter = ({
	bill,
	budget,
	lang,
	isAlert = false,
	children,
}: {
	bill: Bill;
	budget: Budget;
	lang: Locale;
	/** Stands out in red, for "Así quedan" while the limits fall short. */
	isAlert?: boolean;
	children?: ReactNode;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const { limits, total, missing } = budget;
	const isShort = missing > 0;
	const fill = limits > 0 ? Math.min(100, (100 * total) / limits) : 100;
	const status = isShort
		? interpolate(messages.bills.budgetMissing, { amount: money(missing) })
		: total === limits
			? messages.bills.budgetExact
			: interpolate(messages.bills.budgetLeft, {
					amount: money(limits - total),
				});

	return (
		<section
			aria-label={`${messages.bills.budgetLimits} ${money(limits)}. ${interpolate(messages.bills.budgetSpent, { amount: money(total) })}. ${status}.`}
			className={cn(
				"flex flex-col gap-1.5 rounded-xl border-2 bg-card px-3 py-2.5",
				isAlert
					? "border-destructive shadow-sticker [--sticker-color:var(--destructive)]"
					: "border-foreground",
			)}
		>
			<div className="flex items-baseline justify-between gap-2 font-bold text-muted-foreground text-sm">
				<span>{messages.bills.budgetLimits}</span>
				<strong className="font-extrabold text-foreground text-xl tracking-tight">
					{money(limits)}
				</strong>
			</div>
			<div
				aria-hidden="true"
				className="h-3 overflow-hidden rounded-full border-2 border-foreground bg-muted"
			>
				<div
					className={cn(
						"h-full",
						isShort ? "bg-destructive" : "bg-accent-lime",
						total < limits && "border-foreground border-r-2",
					)}
					style={{ width: `${fill}%` }}
				/>
			</div>
			<div className="flex items-baseline justify-between gap-2 font-bold text-sm">
				<span className="text-muted-foreground">
					{interpolate(messages.bills.budgetSpent, { amount: money(total) })}
				</span>
				<output className={cn("font-extrabold", isShort && "text-destructive")}>
					{status}
				</output>
			</div>
			{children}
		</section>
	);
};
