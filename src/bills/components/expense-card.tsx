import { billMoney } from "@/bills/bill-money";
import type { Bill, Expense } from "@/bills/contract";
import { billParticipants, findPerson, leftOutNames } from "@/bills/people";
import { expenseTotal, getCovers } from "@/bills/settlement";
import { splitSummary } from "@/bills/split-summary";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * One expense at a glance: total, who paid what, who shares it, and what
 * each host puts in for their companions.
 */
export const ExpenseCard = ({
	bill,
	expense,
	lang,
	onOpen,
}: {
	bill: Bill;
	expense: Expense;
	lang: Locale;
	onOpen?: () => void;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const total = expenseTotal(expense);
	const leftOut = leftOutNames(bill, expense.participantIds);
	const covers = getCovers(bill, {
		participantIds: expense.participantIds,
		total,
	});

	const payments = expense.payments
		.map(
			(payment) =>
				`${findPerson(bill, payment.personId).name} ${money(payment.amount)}`,
		)
		.join(" · ");
	const split = splitSummary({
		lang,
		total,
		count: expense.participantIds.length,
		peopleCount: billParticipants(bill).length,
		currency: bill.currency,
	});

	const body = (
		<>
			<span className="flex items-baseline justify-between gap-3 font-extrabold text-lg">
				<span className="truncate">{expense.name}</span>
				<span className="shrink-0">{money(total)}</span>
			</span>
			<span className="text-sm">
				<span className="text-muted-foreground">
					{plural(lang, expense.payments.length, messages.bills.paidBy)}{" "}
				</span>
				{payments}
			</span>
			<span className="text-sm">{split}</span>
			{covers.map((cover) => (
				<span
					className="flex w-fit items-center gap-1.5 rounded-full bg-muted py-0.5 pr-2.5 pl-0.5 font-bold text-xs"
					key={cover.hostId}
				>
					<PlayerAvatar
						className="size-5 border-dashed text-[0.625rem]"
						name={cover.companionNames[0] ?? ""}
						seat={findPerson(bill, cover.hostId).seat}
					/>
					{interpolate(messages.bills.coverPill, {
						host: findPerson(bill, cover.hostId).name,
						names: formatList(lang, cover.companionNames),
						amount: money(cover.amount),
					})}
				</span>
			))}
			{leftOut.length > 0 ? (
				<span className="w-fit rounded-full bg-muted px-2.5 py-0.5 font-bold text-xs">
					{interpolate(plural(lang, leftOut.length, messages.bills.leftOut), {
						names: formatList(lang, leftOut),
					})}
				</span>
			) : null}
		</>
	);

	if (!onOpen) {
		return <div className="flex flex-col gap-1.5 px-4 py-3">{body}</div>;
	}

	return (
		<button
			className="sticker-press flex flex-col gap-1.5 rounded-xl border-2 border-foreground bg-card p-4 text-left shadow-sticker"
			onClick={onOpen}
			type="button"
		>
			{body}
		</button>
	);
};
