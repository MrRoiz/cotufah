import { XIcon } from "lucide-react";
import { useState } from "react";

import {
	addCompanion,
	findInExpense,
	isBillFull,
	isNameTaken,
	removeCompanion,
} from "@/bills/bill-edits";
import { NameField } from "@/bills/components/name-field";
import { type Bill, MAX_PEOPLE, type Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * Who a person pays for: dashed rows that can leave, and a field to add
 * another. Companions share expenses without paying; their part lands on the
 * host. Every change saves straight to the bill.
 */
export const CompanionsField = ({
	bill,
	host,
	seat,
	lang,
	onChange,
}: {
	bill: Bill;
	host: Person;
	seat: number;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	const [error, setError] = useState<string | null>(null);

	const add = (name: string): boolean => {
		if (isNameTaken(bill, name)) {
			setError(messages.bills.personTaken);
			return false;
		}
		onChange(addCompanion({ bill, hostId: host.id, name }));
		setError(null);
		return true;
	};

	const remove = (companionId: string) => {
		const blocking = findInExpense(bill, companionId);
		if (blocking !== null) {
			setError(interpolate(messages.bills.personInExpense, { name: blocking }));
			return;
		}
		onChange(removeCompanion(bill, companionId));
		setError(null);
	};

	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="font-extrabold">
				{messages.bills.companionsTitle}
			</legend>
			<p className="mb-1 text-muted-foreground text-sm">
				{interpolate(messages.bills.companionsBody, { name: host.name })}
			</p>

			{host.companions.map((companion) => (
				<div
					className="flex min-h-13 items-center gap-2 rounded-xl border-2 border-foreground border-dashed bg-card pl-2"
					key={companion.id}
				>
					<PlayerAvatar
						className="border-dashed"
						name={companion.name}
						seat={seat}
					/>
					<span className="min-w-0 flex-1 truncate font-bold">
						{companion.name}
					</span>
					<button
						aria-label={interpolate(messages.bills.removePerson, {
							name: companion.name,
						})}
						className="flex size-12 shrink-0 items-center justify-center rounded-full text-muted-foreground"
						onClick={() => remove(companion.id)}
						type="button"
					>
						<XIcon aria-hidden="true" className="size-4" />
					</button>
				</div>
			))}

			<NameField
				addText={messages.bills.addCompanion}
				error={error}
				fullNote={
					isBillFull(bill)
						? interpolate(messages.bills.peopleFull, { max: MAX_PEOPLE })
						: null
				}
				id="new-companion"
				label={interpolate(messages.bills.companionLabel, { name: host.name })}
				onAdd={add}
				placeholder={messages.bills.companionPlaceholder}
			/>
		</fieldset>
	);
};
