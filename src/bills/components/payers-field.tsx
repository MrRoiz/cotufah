import { PlusIcon, XIcon } from "lucide-react";
import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import type { ExpenseDraft } from "@/bills/hooks/use-expense-draft";
import { amountInputMode } from "@/bills/money";
import { findPerson } from "@/bills/people";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Input } from "@/ui/input";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * Who paid and how much: one row per payer, then the rest of the crew as
 * chips to add another. The total below is always the sum of the rows.
 */
export const PayersField = ({
	bill,
	draft,
	lang,
}: {
	bill: Bill;
	draft: ExpenseDraft;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const payerIds = draft.payers.map((payer) => payer.personId);
	const remaining = bill.people.filter(
		(person) => !payerIds.includes(person.id),
	);

	return (
		<fieldset className="flex flex-col gap-3">
			<legend className="mb-3 font-bold text-lg">
				{messages.bills.payersTitle}
			</legend>

			{draft.payers.map((payer) => {
				const { name, seat } = findPerson(bill, payer.personId);
				const inputId = `amount-${payer.personId}`;

				return (
					<div className="flex items-center gap-2" key={payer.personId}>
						<PlayerAvatar name={name} seat={seat} />
						<label
							className="min-w-0 flex-1 truncate font-bold"
							htmlFor={inputId}
						>
							<span className="sr-only">
								{interpolate(messages.bills.amountLabel, { name })}
							</span>
							<span aria-hidden="true">{name}</span>
						</label>
						<Input
							autoComplete="off"
							className="h-12 w-36 rounded-xl px-3 text-right font-bold"
							id={inputId}
							inputMode={amountInputMode(bill.currency)}
							onChange={(event) =>
								draft.setAmount(payer.personId, event.target.value)
							}
							placeholder="0"
							value={payer.amountText}
						/>
						<button
							aria-label={interpolate(messages.bills.removePayer, { name })}
							className="flex size-12 shrink-0 items-center justify-center rounded-full"
							onClick={() => draft.removePayer(payer.personId)}
							type="button"
						>
							<XIcon aria-hidden="true" className="size-4" />
						</button>
					</div>
				);
			})}

			{remaining.length > 0 ? (
				<div className="flex flex-col gap-2">
					<p className="font-bold text-muted-foreground text-sm">
						{draft.payers.length > 0
							? messages.bills.addAnotherPayer
							: messages.bills.addPayer}
					</p>
					<div className="flex flex-wrap gap-2">
						{remaining.map((person) => (
							<button
								className="flex min-h-12 items-center gap-1.5 rounded-full border-2 border-input border-dashed px-3.5 font-bold"
								key={person.id}
								onClick={() => draft.addPayer(person.id)}
								type="button"
							>
								<PlusIcon aria-hidden="true" className="size-4" />
								{person.name}
							</button>
						))}
					</div>
				</div>
			) : null}

			<p className="flex items-baseline justify-end gap-2">
				<span className="text-muted-foreground text-sm">
					{messages.bills.total}
				</span>
				<strong className="font-extrabold text-xl">{money(draft.total)}</strong>
			</p>
		</fieldset>
	);
};
