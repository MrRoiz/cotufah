import { Trash2Icon } from "lucide-react";

import type { Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { useArmedConfirm } from "@/ui/use-armed-confirm";

/**
 * "Quitar", then "Toca otra vez": two taps close together remove someone,
 * so a stray thumb doesn't. Off while the split is frozen.
 */
export const RemovePersonButton = ({
	person,
	disabled,
	isBlocked,
	lang,
	onRemove,
}: {
	person: Person;
	disabled: boolean;
	/** In an expense: the first tap goes straight to `onRemove`, which says why not. */
	isBlocked: boolean;
	lang: Locale;
	onRemove: () => void;
}) => {
	const messages = getMessages(lang);
	const { name } = person;
	const companions = person.companions.map((companion) => companion.name);
	// Their companions go with them, so the label names them too.
	const label =
		companions.length === 0
			? interpolate(messages.bills.removePerson, { name })
			: interpolate(messages.bills.removeWithCompanions, {
					name,
					names: formatList(lang, companions),
				});
	const { isArmed, arm } = useArmedConfirm();

	return (
		<Button
			aria-label={
				isArmed ? interpolate(messages.bills.removeArmedLabel, { name }) : label
			}
			className={cn(
				isArmed
					? "border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/85 hover:text-destructive-foreground"
					: "border-foreground",
			)}
			disabled={disabled}
			onClick={isArmed || isBlocked ? onRemove : arm}
			size="lg"
			type="button"
			variant="outline"
		>
			<Trash2Icon aria-hidden="true" />
			{isArmed ? messages.bills.removeArmed : messages.bills.removeShort}
		</Button>
	);
};
