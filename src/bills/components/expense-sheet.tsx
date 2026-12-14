import { Trash2Icon } from "lucide-react";

import { BudgetCounter } from "@/bills/components/budget-counter";
import { ParticipantsField } from "@/bills/components/participants-field";
import { PayersField } from "@/bills/components/payers-field";
import { type Bill, type Expense, MAX_NAME } from "@/bills/contract";
import { useExpenseDraft } from "@/bills/hooks/use-expense-draft";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";
import { useArmedConfirm } from "@/ui/use-armed-confirm";

/**
 * Writing or editing one expense: what for, who paid, who is in. When
 * everyone in the bill's expenses has a limit, the shared counter counts this
 * one as it is typed; going over warns but still saves.
 */
export const ExpenseSheet = ({
	bill,
	expense,
	lang,
	onSave,
	onRemove,
	onClose,
}: {
	bill: Bill;
	expense?: Expense;
	lang: Locale;
	onSave: (expense: Expense) => void;
	onRemove: (expenseId: string) => void;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	const draft = useExpenseDraft({ bill, expense, lang });
	const { isArmed, arm } = useArmedConfirm();

	const save = () => {
		const built = draft.build();
		if (built) {
			onSave(built);
		}
	};

	const remove = () => {
		if (!expense) {
			return;
		}
		if (isArmed) {
			onRemove(expense.id);
			return;
		}
		arm();
	};

	return (
		<Sheet onOpenChange={(open) => (open ? undefined : onClose())} open>
			<SheetContent className="max-h-[92dvh] overflow-y-auto" side="bottom">
				<SheetHeader>
					<SheetTitle className="font-display font-extrabold text-2xl leading-none">
						{expense ? messages.bills.editExpense : messages.bills.newExpense}
					</SheetTitle>
					<SheetDescription>{bill.name}</SheetDescription>
				</SheetHeader>

				<div className="flex flex-col gap-6 px-4 pb-6">
					<div className="flex flex-col gap-2">
						<label className="font-bold text-lg" htmlFor="expense-name">
							{messages.bills.expenseNameLabel}
						</label>
						<Input
							className="h-13 rounded-xl px-4 font-bold"
							id="expense-name"
							maxLength={MAX_NAME}
							onChange={(event) => draft.setName(event.target.value)}
							placeholder={messages.bills.expenseNamePlaceholder}
							value={draft.name}
						/>
					</div>

					<PayersField bill={bill} draft={draft} lang={lang} />
					<ParticipantsField bill={bill} draft={draft} lang={lang} />

					{draft.budget.isEveryoneCapped ? (
						<BudgetCounter bill={bill} budget={draft.budget} lang={lang}>
							{draft.budget.missing > 0 ? (
								<p className="text-sm">{messages.bills.budgetExpenseShort}</p>
							) : null}
						</BudgetCounter>
					) : null}

					{draft.error ? (
						<p className="font-bold text-destructive text-sm" role="alert">
							{draft.error}
						</p>
					) : null}

					<div className="flex flex-col gap-2">
						<Button onClick={save} size="lg" type="button" variant="sticker">
							{messages.bills.saveExpense}
						</Button>
						{expense ? (
							<Button
								className={cn(
									isArmed
										? "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/85 hover:text-destructive-foreground"
										: "text-destructive",
								)}
								onClick={remove}
								size="lg"
								type="button"
								variant="outline"
							>
								<Trash2Icon aria-hidden="true" />
								{isArmed
									? messages.bills.removeConfirm
									: messages.bills.removeExpense}
							</Button>
						) : null}
					</div>
				</div>
			</SheetContent>
		</Sheet>
	);
};
