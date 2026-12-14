import { useState } from "react";

import { isNameTaken, renamePerson } from "@/bills/bill-edits";
import { type Bill, MAX_NAME, type Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { Input } from "@/ui/input";

/** Someone's name, saved as it is typed; a name that is taken or empty waits. */
export const PersonNameField = ({
	bill,
	person,
	lang,
	onChange,
}: {
	bill: Bill;
	person: Person;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	// The field keeps what is typed; the bill only takes a name that is valid.
	const [name, setName] = useState(person.name);
	const [error, setError] = useState<string | null>(null);

	const rename = (value: string) => {
		setName(value);
		const trimmed = value.trim();
		const isSame =
			trimmed.toLocaleLowerCase() === person.name.toLocaleLowerCase();
		if (!trimmed) {
			return;
		}
		if (!isSame && isNameTaken(bill, trimmed)) {
			setError(messages.bills.personTaken);
			return;
		}
		onChange(renamePerson({ bill, personId: person.id, name: trimmed }));
		setError(null);
	};

	return (
		<div className="flex flex-col gap-1.5">
			<label className="font-extrabold" htmlFor="person-name">
				{messages.bills.personLabel}
			</label>
			<Input
				aria-describedby={error ? "person-name-error" : undefined}
				aria-invalid={error !== null}
				className="h-12 rounded-xl px-4 font-bold"
				id="person-name"
				maxLength={MAX_NAME}
				onChange={(event) => rename(event.target.value)}
				value={name}
			/>
			{error ? (
				<p
					className="font-bold text-destructive text-sm"
					id="person-name-error"
					role="alert"
				>
					{error}
				</p>
			) : null}
		</div>
	);
};
