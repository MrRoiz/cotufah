import { useState } from "react";
import { toast } from "sonner";

import { findInExpense, isFrozen, removePerson } from "@/bills/bill-edits";
import { PersonFields } from "@/bills/components/person-fields";
import { PersonNameField } from "@/bills/components/person-name-field";
import { RemovePersonButton } from "@/bills/components/remove-person-button";
import type { Bill, Person } from "@/bills/contract";
import { useAdjustDraft } from "@/bills/hooks/use-adjust-draft";
import { savedLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";

/**
 * One of the crew: their name, who they pay for, how much they can put in,
 * and leaving the bill, which takes their companions along. The name and the
 * companions save as they change; the limit waits for "Listo". Once a payment
 * is marked only the name can change.
 */
export const PersonSheet = ({
	bill,
	person,
	seat,
	lang,
	onChange,
	onClose,
}: {
	bill: Bill;
	person: Person;
	seat: number;
	lang: Locale;
	/** Whether the change was saved: a failed write keeps the sheet open. */
	onChange: (bill: Bill) => boolean;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	const draft = useAdjustDraft({ bill, personId: person.id, lang });
	const [removeError, setRemoveError] = useState<string | null>(null);
	const frozen = isFrozen(bill);
	const name = person.name;

	const remove = () => {
		const blocking = findInExpense(bill, person.id);
		if (blocking !== null) {
			setRemoveError(
				interpolate(messages.bills.personInExpense, { name: blocking }),
			);
			return;
		}
		onChange(removePerson(bill, person.id));
		onClose();
	};

	// A frozen bill keeps its limit as it is: "Listo" only closes.
	const canFinish = frozen || draft.canSave;
	const done = () => {
		if (frozen) {
			onClose();
			return;
		}
		if (!onChange(draft.nextBill)) {
			return;
		}
		const saved = person.adjust;
		if (
			saved?.mode !== draft.adjust?.mode ||
			saved?.amount !== draft.adjust?.amount
		) {
			toast.success(messages.bills.adjustSaved, {
				description: savedLine({ bill, name, adjust: draft.adjust, lang }),
			});
		}
		onClose();
	};

	return (
		<Sheet onOpenChange={(open) => (open ? undefined : onClose())} open>
			<SheetContent
				className="max-h-[92dvh] overflow-y-auto"
				// Opening someone's sheet is to look first; the keyboard waits for a tap.
				onOpenAutoFocus={(event) => event.preventDefault()}
				side="bottom"
			>
				<SheetHeader>
					<SheetTitle className="font-display font-extrabold text-2xl leading-none">
						{name}
					</SheetTitle>
					<SheetDescription className="sr-only">
						{interpolate(messages.bills.companionsBody, { name })}
					</SheetDescription>
				</SheetHeader>

				<div className="flex flex-col gap-5 px-4 pb-4">
					<PersonNameField
						bill={bill}
						lang={lang}
						onChange={onChange}
						person={person}
					/>
					<PersonFields
						bill={bill}
						draft={draft}
						lang={lang}
						onChange={onChange}
						person={person}
						seat={seat}
					/>
					{removeError ? (
						<p className="font-bold text-destructive text-sm" role="alert">
							{removeError}
						</p>
					) : null}
				</div>

				<div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5 border-border border-t-2 px-4 pt-3 pb-safe">
					<RemovePersonButton
						disabled={frozen}
						isBlocked={findInExpense(bill, person.id) !== null}
						lang={lang}
						onRemove={remove}
						person={person}
					/>
					<Button
						disabled={!canFinish}
						onClick={done}
						size="lg"
						type="button"
						variant={canFinish ? "sticker" : "outline"}
					>
						{messages.bills.companionsDone}
					</Button>
				</div>
			</SheetContent>
		</Sheet>
	);
};
