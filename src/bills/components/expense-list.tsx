import { LockIcon, PlusIcon } from "lucide-react";
import { useState } from "react";

import { isFrozen, removeExpense, saveExpense } from "@/bills/bill-edits";
import { ExpenseCard } from "@/bills/components/expense-card";
import { ExpenseSheet } from "@/bills/components/expense-sheet";
import {
	type Bill,
	type Expense,
	MAX_EXPENSES,
	MIN_PEOPLE,
} from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

type Editing = { kind: "new" } | { kind: "edit"; expense: Expense };

/** The bill's expenses; tapping one, or "add", opens the expense sheet. */
export const ExpenseList = ({
	bill,
	lang,
	onChange,
}: {
	bill: Bill;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	const [editing, setEditing] = useState<Editing | null>(null);
	const hasCrew = bill.people.length >= MIN_PEOPLE;
	// A frozen split keeps its expenses as they are: none opens, none is added.
	const frozen = isFrozen(bill);
	const canAdd = !frozen && hasCrew && bill.expenses.length < MAX_EXPENSES;

	return (
		<section className="flex flex-col gap-3">
			<h2 className="font-extrabold text-sm uppercase tracking-wide">
				{messages.bills.expensesTitle}
			</h2>

			{frozen ? (
				// Read-only, like a settled bill's list: one card, a row per expense.
				<div className="flex flex-col divide-y-2 divide-border rounded-xl border-2 border-border bg-card">
					{bill.expenses.map((expense) => (
						<ExpenseCard
							bill={bill}
							expense={expense}
							key={expense.id}
							lang={lang}
						/>
					))}
				</div>
			) : (
				bill.expenses.map((expense) => (
					<ExpenseCard
						bill={bill}
						expense={expense}
						key={expense.id}
						lang={lang}
						onOpen={() => setEditing({ kind: "edit", expense })}
					/>
				))
			)}

			<button
				className="flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 border-input border-dashed px-4 font-extrabold text-muted-foreground disabled:opacity-60"
				disabled={!canAdd}
				onClick={() => setEditing({ kind: "new" })}
				type="button"
			>
				{frozen ? (
					<LockIcon aria-hidden="true" className="size-4.5" />
				) : (
					<PlusIcon aria-hidden="true" className="size-5" />
				)}
				{messages.bills.addExpense}
			</button>
			{hasCrew ? null : (
				<p className="text-muted-foreground text-sm">
					{interpolate(messages.bills.needPeople, { min: MIN_PEOPLE })}
				</p>
			)}

			{editing ? (
				<ExpenseSheet
					bill={bill}
					expense={editing.kind === "edit" ? editing.expense : undefined}
					key={editing.kind === "edit" ? editing.expense.id : "new"}
					lang={lang}
					onClose={() => setEditing(null)}
					onRemove={(expenseId) => {
						onChange(removeExpense(bill, expenseId));
						setEditing(null);
					}}
					onSave={(expense) => {
						onChange(saveExpense(bill, expense));
						setEditing(null);
					}}
				/>
			) : null}
		</section>
	);
};
