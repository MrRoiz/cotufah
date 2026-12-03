import { Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { billTotal, getPendingTransfers } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { cn } from "@/lib/utils";
import { CardMenu, RemoveMenuItem } from "@/ui/card-menu";

/**
 * One bill in the list: the whole card opens it, "⋯" deletes it. A settled
 * bill drops its sticker shadow so the open ones stand out.
 */
export const BillCard = ({
	bill,
	lang,
	onRemove,
}: {
	bill: Bill;
	lang: Locale;
	onRemove: () => void;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const isSettled = bill.settledAt !== undefined;
	const pending = getPendingTransfers(bill).length;
	const meta = [
		plural(lang, bill.people.length, messages.bills.peopleCount),
		plural(lang, bill.expenses.length, messages.bills.expenseCount),
	].join(" · ");

	return (
		<li
			className={cn(
				"flex items-start gap-2 rounded-xl border-2 bg-card py-3.5 pr-3 pl-4",
				isSettled ? "border-border" : "border-foreground shadow-sticker",
			)}
		>
			<Link
				className="flex min-w-0 flex-1 flex-col gap-2"
				params={{ lang, billId: bill.id }}
				to="/$lang/bills/$billId"
			>
				<span className="truncate font-extrabold text-lg">{bill.name}</span>
				<span className="text-muted-foreground text-sm">{meta}</span>
				<span className="flex flex-wrap items-center gap-2">
					<span className="font-extrabold">{money(billTotal(bill))}</span>
					{isSettled ? (
						<span className="flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 font-extrabold text-xs">
							<CheckIcon
								aria-hidden="true"
								className="size-3.5"
								strokeWidth={3}
							/>
							{messages.bills.settled}
						</span>
					) : pending > 0 ? (
						<span className="rounded-full border-2 border-foreground bg-accent-cyan px-2.5 py-0.5 font-extrabold text-accent-ink text-xs">
							{plural(lang, pending, messages.bills.pendingCount)}
						</span>
					) : null}
				</span>
			</Link>

			<CardMenu
				label={interpolate(messages.bills.moreOptions, { name: bill.name })}
			>
				<RemoveMenuItem
					confirmLabel={messages.bills.removeConfirm}
					label={messages.bills.remove}
					onConfirm={onRemove}
				/>
			</CardMenu>
		</li>
	);
};
