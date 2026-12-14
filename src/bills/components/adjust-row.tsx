import { AdjustFields } from "@/bills/components/adjust-fields";
import type { Bill, Person } from "@/bills/contract";
import { useAdjustDraft } from "@/bills/hooks/use-adjust-draft";
import { savedLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";

/** An opened row of "Así quedan": the three modes, the amount, the live checks and "Listo". */
export const AdjustRow = ({
	bill,
	person,
	lang,
	onSave,
}: {
	bill: Bill;
	person: Person;
	lang: Locale;
	/** The bill with the new mode, and a line saying it back. */
	onSave: (bill: Bill, savedLine: string) => void;
}) => {
	const messages = getMessages(lang);
	const draft = useAdjustDraft({ bill, personId: person.id, lang });

	return (
		<form
			className="flex flex-col gap-3 rounded-xl bg-muted p-3"
			onSubmit={(event) => {
				event.preventDefault();
				if (draft.canSave) {
					onSave(
						draft.nextBill,
						savedLine({ bill, name: person.name, adjust: draft.adjust, lang }),
					);
				}
			}}
		>
			<AdjustFields
				bill={bill}
				draft={draft}
				lang={lang}
				legend={interpolate(messages.bills.adjustTitle, { name: person.name })}
				modes={["fair", "extra", "cap"]}
				person={person}
			/>
			<Button
				className="self-end"
				disabled={!draft.canSave}
				size="lg"
				type="submit"
				variant={draft.canSave ? "sticker" : "outline"}
			>
				{messages.bills.adjustDone}
			</Button>
		</form>
	);
};
