import type { Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";

/** Under the companions: who this person pays for, and that it is per expense. */
export const CompanionsNote = ({
	person,
	lang,
}: {
	person: Person;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const names = person.companions.map((companion) => companion.name);
	return (
		<p className="flex flex-col gap-0.5 rounded-xl bg-muted p-3">
			<strong className="font-extrabold">
				{names.length === 0
					? interpolate(messages.bills.companionsNone, { name: person.name })
					: interpolate(messages.bills.paysFor, {
							name: person.name,
							count: names.length + 1,
							names: formatList(lang, names),
						})}
			</strong>
			<span className="text-muted-foreground text-sm">
				{messages.bills.companionsPerExpense}
			</span>
		</p>
	);
};
