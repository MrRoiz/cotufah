import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { renameBill } from "@/bills/bill-edits";
import { billMoney } from "@/bills/bill-money";
import { ExpenseList } from "@/bills/components/expense-list";
import { PeopleField } from "@/bills/components/people-field";
import { type Bill, MAX_NAME } from "@/bills/contract";
import { formatDay } from "@/bills/format-day";
import { billTotal, getTransfers } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { Input } from "@/ui/input";
import { SummaryButton } from "@/ui/summary-button";

/** An open bill: its name, the crew and the expenses, then who pays whom. */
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
	const money = billMoney(bill, lang);
	const navigate = useNavigate();
	// The field keeps what is typed; the bill only takes a name that is valid.
	const [name, setName] = useState(bill.name);
	const hasExpenses = bill.expenses.length > 0;

	const rename = (value: string) => {
		setName(value);
		const trimmed = value.trim();
		if (trimmed) {
			onChange(renameBill(bill, trimmed));
		}
	};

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

	const summary = hasExpenses
		? interpolate(messages.bills.settleSummary, {
				total: money(billTotal(bill)),
				transfers: plural(
					lang,
					getTransfers(bill).length,
					messages.bills.transferCount,
				),
			})
		: messages.bills.nothingToSettle;

	return (
		<AppShell
			footer={
				<SummaryButton
					disabled={!hasExpenses}
					label={messages.bills.settleCta}
					onClick={() =>
						navigate({
							to: "/$lang/bills/$billId/settle",
							params: { lang, billId: bill.id },
						})
					}
					summary={summary}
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
				<div className="flex flex-col gap-2">
					<label className="font-bold text-lg" htmlFor="bill-name">
						{messages.bills.nameLabel}
					</label>
					<Input
						className="h-14 rounded-xl border-foreground px-4 font-bold text-lg"
						id="bill-name"
						maxLength={MAX_NAME}
						onChange={(event) => rename(event.target.value)}
						value={name}
					/>
				</div>

				<PeopleField bill={bill} lang={lang} onChange={onChange} />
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
