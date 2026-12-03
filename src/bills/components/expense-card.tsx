import { billMoney } from "@/bills/bill-money";
import type { Bill, Expense } from "@/bills/contract";
import { findPerson, leftOutNames } from "@/bills/people";
import { expenseTotal } from "@/bills/settlement";
import { splitSummary } from "@/bills/split-summary";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";

/** One expense at a glance: total, who paid what, and who shares it. */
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
		peopleCount: bill.people.length,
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
