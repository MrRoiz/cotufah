import { useNavigate } from "@tanstack/react-router";

import { isFrozen } from "@/bills/bill-edits";
import { BillNameField } from "@/bills/components/bill-name-field";
import { BudgetCounter } from "@/bills/components/budget-counter";
import { ExpenseList } from "@/bills/components/expense-list";
import { LockNote } from "@/bills/components/lock-note";
import { PeopleField } from "@/bills/components/people-field";
import type { Bill } from "@/bills/contract";
import { formatDay } from "@/bills/format-day";
import { settleLine } from "@/bills/settle-status";
import { getBudget, getSplit } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { SummaryButton } from "@/ui/summary-button";

/**
 * An open bill: its name, the crew and the expenses, then who pays whom. The
 * shared counter shows once everyone in its expenses has a limit. With a
 * payment marked only names change: no one joins, no expense opens.
 */
export const BillEditor = ({
	bill,
	lang,
	error,
	onChange,
}: {
	bill: Bill;
	lang: Locale;
	error: string | null;
	/** Whether the change was saved. */
	onChange: (bill: Bill) => boolean;
}) => {
	const messages = getMessages(lang);
	const navigate = useNavigate();
	const frozen = isFrozen(bill);
	const split = getSplit(bill);
	const budget = getBudget(bill, split);

	const companionCount = bill.people.reduce(
		(sum, person) => sum + person.companions.length,
		0,
	);
	const peopleLabel = plural(
		lang,
		bill.people.length,
		messages.bills.peopleCount,
	);
	// "3 dic · 4 personas + 1 · 2 gastos"
	const subtitle = [
		formatDay(bill.createdAt, lang),
		companionCount > 0
			? `${peopleLabel} ${interpolate(messages.bills.companionsCount, { count: companionCount })}`
			: peopleLabel,
		plural(lang, bill.expenses.length, messages.bills.expenseCount),
	].join(" · ");

	return (
		<AppShell
			footer={
				<SummaryButton
					disabled={bill.expenses.length === 0}
					label={messages.bills.settleCta}
					onClick={() =>
						navigate({
							to: "/$lang/bills/$billId/settle",
							params: { lang, billId: bill.id },
						})
					}
					summary={settleLine({ bill, split, lang })}
				/>
			}
		>
			<AppPageHeader
				back={
					<BackLink
						label={messages.common.back}
						params={{ lang }}
						to="/$lang/bills"
					/>
				}
				subtitle={subtitle}
				title={bill.name}
			/>

			<div className="flex flex-col gap-7">
				{frozen ? (
					<LockNote lang={lang}>{messages.bills.frozenBill}</LockNote>
				) : null}
				<BillNameField bill={bill} lang={lang} onChange={onChange} />
				<PeopleField bill={bill} lang={lang} onChange={onChange} />
				{budget.isEveryoneCapped ? (
					<BudgetCounter bill={bill} budget={budget} lang={lang} />
				) : null}
				<ExpenseList bill={bill} lang={lang} onChange={onChange} />

				{error ? (
					<p className="font-bold text-destructive text-sm" role="alert">
						{error}
					</p>
				) : null}
			</div>
		</AppShell>
	);
};
