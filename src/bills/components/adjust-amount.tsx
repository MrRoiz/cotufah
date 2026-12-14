import { useId } from "react";

import { billMoney } from "@/bills/bill-money";
import { BudgetCounter } from "@/bills/components/budget-counter";
import type { Bill, Person } from "@/bills/contract";
import type { AdjustDraft } from "@/bills/hooks/use-adjust-draft";
import { amountInputMode, currencySymbol } from "@/bills/money";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";
import { Input } from "@/ui/input";

/**
 * The amount for "Pone más" or "Tiene límite": the field, a line on what it
 * means, and the live checks (the most they can put in on top, and the shared
 * counter once everyone has a limit). "Lo justo" has no amount.
 */
export const AdjustAmount = ({
	bill,
	person,
	draft,
	lang,
}: {
	bill: Bill;
	person: Person;
	draft: AdjustDraft;
	lang: Locale;
}) => {
	const id = useId();
	if (draft.mode === "fair") {
		return null;
	}

	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const isCap = draft.mode === "cap";
	const companions = person.companions.map((companion) => companion.name);
	const hint = isCap
		? companions.length > 0
			? interpolate(messages.bills.capHintWith, {
					names: formatList(lang, companions),
				})
			: messages.bills.capHint
		: interpolate(messages.bills.extraHint, { max: money(draft.max) });
	const isOverMax = draft.problem === "overMax";

	return (
		<div className="flex min-w-0 flex-col gap-2.5">
			<label
				htmlFor={`${id}-amount`}
				className="flex h-14 items-center gap-1.5 rounded-2xl border-2 border-foreground bg-card px-3.5 has-aria-invalid:border-destructive has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
			>
				<span
					aria-hidden="true"
					className="font-extrabold text-muted-foreground text-xl"
				>
					{currencySymbol({ currency: bill.currency, locale: lang })}
				</span>
				<Input
					aria-describedby={`${id}-hint`}
					aria-invalid={isOverMax}
					aria-label={interpolate(
						isCap ? messages.bills.capLabel : messages.bills.extraLabel,
						{ name: person.name },
					)}
					autoComplete="off"
					id={`${id}-amount`}
					className="h-12 flex-1 border-0 bg-transparent px-0 font-extrabold text-2xl focus-visible:ring-0 aria-invalid:ring-0 md:text-2xl dark:bg-transparent"
					inputMode={amountInputMode(bill.currency)}
					onChange={(event) => draft.setAmountText(event.target.value)}
					placeholder="0"
					value={draft.amountText}
				/>
				<span className="whitespace-nowrap font-bold text-muted-foreground text-sm">
					{isCap ? messages.bills.capSuffix : messages.bills.extraSuffix}
				</span>
			</label>

			<p className="text-muted-foreground text-sm" id={`${id}-hint`}>
				{hint}
			</p>

			{isOverMax ? (
				<p
					className="rounded-xl border-2 border-destructive bg-card px-3 py-2.5 font-bold text-destructive text-sm"
					role="alert"
				>
					{interpolate(messages.bills.extraTooMuch, { max: money(draft.max) })}
				</p>
			) : null}

			{draft.budget.isEveryoneCapped ? (
				<BudgetCounter bill={bill} budget={draft.budget} lang={lang} />
			) : null}
		</div>
	);
};
