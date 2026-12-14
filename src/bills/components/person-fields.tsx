import { isFrozen } from "@/bills/bill-edits";
import { AdjustFields } from "@/bills/components/adjust-fields";
import { CompanionsField } from "@/bills/components/companions-field";
import { CompanionsNote } from "@/bills/components/companions-note";
import { LockNote } from "@/bills/components/lock-note";
import type { Bill, Person } from "@/bills/contract";
import type { AdjustDraft } from "@/bills/hooks/use-adjust-draft";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/**
 * What moves money in someone's sheet: who they pay for and their limit.
 * With a payment marked it all stays put, and says where to unlock it.
 */
export const PersonFields = ({
	bill,
	person,
	seat,
	draft,
	lang,
	onChange,
}: {
	bill: Bill;
	person: Person;
	seat: number;
	draft: AdjustDraft;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	const name = person.name;
	const frozen = isFrozen(bill);
	return (
		<>
			{frozen ? (
				<LockNote lang={lang}>
					{interpolate(messages.bills.frozenSheet, { name })}
				</LockNote>
			) : null}
			{/* A disabled fieldset turns off every control inside it at once. */}
			<fieldset className="flex min-w-0 flex-col gap-5" disabled={frozen}>
				<CompanionsField
					bill={bill}
					host={person}
					lang={lang}
					onChange={onChange}
					seat={seat}
				/>
				<CompanionsNote lang={lang} person={person} />
				<AdjustFields
					bill={bill}
					draft={draft}
					lang={lang}
					legend={interpolate(messages.bills.capQuestion, { name })}
					// "Pone más" is set in "Así quedan"; a saved one still shows here.
					modes={
						person.adjust?.mode === "extra"
							? ["fair", "extra", "cap"]
							: ["fair", "cap"]
					}
					person={person}
				/>
			</fieldset>
			{/* "Así quedan" opens once there is an expense. */}
			{frozen || bill.expenses.length === 0 ? null : (
				<p className="rounded-xl bg-muted p-3 font-semibold text-muted-foreground text-sm">
					{interpolate(messages.bills.extraInSettle, { name })}
				</p>
			)}
		</>
	);
};
