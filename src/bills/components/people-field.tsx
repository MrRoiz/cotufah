import { useState } from "react";

import {
	addPerson,
	isBillFull,
	isFrozen,
	isNameTaken,
} from "@/bills/bill-edits";
import { AddPersonChip } from "@/bills/components/add-person-chip";
import { HostsLines } from "@/bills/components/hosts-lines";
import { PersonChip } from "@/bills/components/person-chip";
import { PersonSheet } from "@/bills/components/person-sheet";
import { type Bill, MAX_PEOPLE } from "@/bills/contract";
import { adjustLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

const ERROR_ID = "people-error";

/**
 * The bill's crew as chips, ending in "+ Agregar". Tapping a chip opens that
 * person's sheet: their name, who they pay for, their limit, and leaving the
 * bill. Under the chips, a line per person who pays for others.
 */
export const PeopleField = ({
	bill,
	lang,
	onChange,
}: {
	bill: Bill;
	lang: Locale;
	/** Whether the change was saved. */
	onChange: (bill: Bill) => boolean;
}) => {
	const messages = getMessages(lang);
	const [error, setError] = useState<string | null>(null);
	const [openId, setOpenId] = useState<string | null>(null);
	const openSeat = bill.people.findIndex((person) => person.id === openId);
	const openPerson = bill.people[openSeat];
	const isFull = isBillFull(bill);

	const add = (name: string): boolean => {
		if (isNameTaken(bill, name)) {
			setError(messages.bills.personTaken);
			return false;
		}
		onChange(addPerson(bill, name));
		setError(null);
		return true;
	};

	return (
		<section className="flex flex-col gap-2.5">
			<h2 className="font-extrabold text-sm uppercase tracking-wide">
				{messages.bills.peopleTitle}
			</h2>

			<ul className="flex flex-wrap gap-2">
				{bill.people.map((person, index) => {
					const marker = adjustLine({ bill, adjust: person.adjust, lang });
					return (
						<PersonChip
							key={person.id}
							label={interpolate(
								marker
									? messages.bills.openPersonMarked
									: messages.bills.openCompanions,
								{ name: person.name, marker: marker ?? "" },
							)}
							marker={marker}
							onOpen={() => setOpenId(person.id)}
							person={person}
							seat={index}
						/>
					);
				})}
				{/* No one joins a frozen split; sheets still open to rename. */}
				{isFull || isFrozen(bill) ? null : (
					<AddPersonChip
						errorId={ERROR_ID}
						hasError={error !== null}
						isAlone={bill.people.length === 0}
						label={messages.bills.personLabel}
						onAdd={add}
						placeholder={messages.bills.personPlaceholder}
						text={messages.bills.addPersonChip}
						wideText={messages.bills.addPerson}
					/>
				)}
			</ul>

			{error ? (
				<p
					className="font-bold text-destructive text-sm"
					id={ERROR_ID}
					role="alert"
				>
					{error}
				</p>
			) : null}
			{isFull ? (
				<p className="text-muted-foreground text-sm">
					{interpolate(messages.bills.peopleFull, { max: MAX_PEOPLE })}
				</p>
			) : null}

			<HostsLines bill={bill} lang={lang} />

			{openPerson ? (
				<PersonSheet
					bill={bill}
					lang={lang}
					onChange={onChange}
					onClose={() => setOpenId(null)}
					person={openPerson}
					seat={openSeat}
				/>
			) : null}
		</section>
	);
};
