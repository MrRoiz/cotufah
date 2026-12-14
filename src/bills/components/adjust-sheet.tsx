import { billMoney } from "@/bills/bill-money";
import { AdjustAmount } from "@/bills/components/adjust-amount";
import { AdjustModeCards } from "@/bills/components/adjust-mode-cards";
import type { Bill, Person } from "@/bills/contract";
import { useAdjustDraft } from "@/bills/hooks/use-adjust-draft";
import { findPerson } from "@/bills/people";
import { savedLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";
import { PlayerAvatar } from "@/ui/player-avatar";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";

/**
 * "Así quedan" for one person: how they put in, as described cards, the
 * amount when there is one, and "Listo". Nothing changes until "Listo";
 * mount it per person (keyed by their id), like the draft it holds.
 */
export const AdjustSheet = ({
	bill,
	person,
	share,
	lang,
	onSave,
	onClose,
}: {
	bill: Bill;
	person: Person;
	/** Their part as the bill stands. */
	share: number;
	lang: Locale;
	/** The bill with the new mode, and a line saying it back. */
	onSave: (bill: Bill, savedLine: string) => void;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	const draft = useAdjustDraft({ bill, personId: person.id, lang });
	const { seat } = findPerson(bill, person.id);
	const title = interpolate(messages.bills.adjustTitle, { name: person.name });
	const saved = person.adjust;
	const isChanged =
		draft.mode !== (saved?.mode ?? "fair") ||
		draft.adjust?.amount !== saved?.amount;
	const canSave = isChanged && draft.canSave;

	const save = () => {
		if (canSave) {
			onSave(
				draft.nextBill,
				savedLine({ bill, name: person.name, adjust: draft.adjust, lang }),
			);
		}
	};

	return (
		<Sheet onOpenChange={(open) => (open ? undefined : onClose())} open>
			<SheetContent
				className="max-h-[92dvh] overflow-y-auto"
				// Opening someone is to look first; the keyboard waits for a tap.
				onOpenAutoFocus={(event) => event.preventDefault()}
				side="bottom"
			>
				<SheetHeader className="flex-row items-center gap-3 pr-14">
					<PlayerAvatar className="size-11" name={person.name} seat={seat} />
					<span className="flex min-w-0 flex-col">
						<SheetTitle className="font-display font-extrabold text-2xl leading-tight">
							{title}
						</SheetTitle>
						<SheetDescription>
							{interpolate(messages.bills.adjustNow, {
								amount: billMoney(bill, lang)(share),
							})}
						</SheetDescription>
					</span>
				</SheetHeader>

				<form
					className="flex flex-col gap-3.5"
					onSubmit={(event) => {
						event.preventDefault();
						save();
					}}
				>
					<div className="flex flex-col gap-3.5 px-4">
						<AdjustModeCards draft={draft} lang={lang} legend={title} />
						<AdjustAmount
							bill={bill}
							draft={draft}
							lang={lang}
							person={person}
						/>
					</div>
					<div className="flex flex-col border-border border-t-2 px-4 pt-3 pb-safe">
						<Button
							disabled={!canSave}
							size="lg"
							type="submit"
							variant={canSave ? "sticker" : "outline"}
						>
							{isChanged
								? messages.bills.adjustDone
								: messages.bills.adjustNoChange}
						</Button>
					</div>
				</form>
			</SheetContent>
		</Sheet>
	);
};
