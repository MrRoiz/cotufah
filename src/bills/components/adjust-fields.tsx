import { useId } from "react";

import { billMoney } from "@/bills/bill-money";
import { BudgetCounter } from "@/bills/components/budget-counter";
import type { Bill, Person } from "@/bills/contract";
import type { AdjustDraft, DraftMode } from "@/bills/hooks/use-adjust-draft";
import { amountInputMode } from "@/bills/money";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";
import { Input } from "@/ui/input";
import { SegmentedControl } from "@/ui/segmented-control";

/**
 * How much someone puts in: the modes, the amount when there is one, a line
 * on what it means, and the live checks: the most they can put in on top,
 * and the shared counter once everyone has a limit.
 */
export const AdjustFields = ({
	bill,
	person,
	draft,
	modes,
	legend,
	lang,
}: {
	bill: Bill;
	person: Person;
	draft: AdjustDraft;
	modes: DraftMode[];
	legend: string;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const id = useId();
	const labels: Record<DraftMode, string> = {
		fair: messages.bills.adjustFair,
		extra: messages.bills.adjustExtra,
		cap: messages.bills.adjustCap,
	};
	const companions = person.companions.map((companion) => companion.name);
	const hint =
		draft.mode === "cap"
			? companions.length > 0
				? interpolate(messages.bills.capHintWith, {
						names: formatList(lang, companions),
					})
				: messages.bills.capHint
			: draft.mode === "extra"
				? interpolate(messages.bills.extraHint, { max: money(draft.max) })
				: messages.bills.fairHint;
	const isOverMax = draft.problem === "overMax";

	return (
		<div className="flex min-w-0 flex-col gap-2.5">
			<p aria-hidden="true" className="font-extrabold">
				{legend}
			</p>
			<SegmentedControl
				label={legend}
				onChange={draft.setMode}
				options={modes.map((mode) => ({ value: mode, label: labels[mode] }))}
				value={draft.mode}
			/>

			{draft.mode === "fair" ? null : (
				<div className="flex items-center gap-2">
					<Input
						aria-describedby={`${id}-hint`}
						aria-invalid={isOverMax}
						aria-label={interpolate(
							draft.mode === "cap"
								? messages.bills.capLabel
								: messages.bills.extraLabel,
							{ name: person.name },
						)}
						autoComplete="off"
						className="h-12 flex-1 rounded-xl px-3 font-extrabold text-xl md:text-xl"
						inputMode={amountInputMode(bill.currency)}
						onChange={(event) => draft.setAmountText(event.target.value)}
						placeholder="0"
						value={draft.amountText}
					/>
					<span className="whitespace-nowrap font-bold text-muted-foreground text-sm">
						{draft.mode === "cap"
							? messages.bills.capSuffix
							: messages.bills.extraSuffix}
					</span>
				</div>
			)}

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
