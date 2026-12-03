import { PlusIcon } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";

import {
	addPerson,
	isInAnExpense,
	isNameTaken,
	removePerson,
} from "@/bills/bill-edits";
import { type Bill, MAX_NAME, MAX_PEOPLE, type Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { PlayerChip } from "@/ui/player-chip";

/**
 * The bill's crew as chips plus one name field: type, Enter, next. Someone
 * who paid or joined an expense cannot leave until that expense lets them go.
 */
export const PeopleField = ({
	bill,
	lang,
	onChange,
}: {
	bill: Bill;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	const inputRef = useRef<HTMLInputElement>(null);
	const [draft, setDraft] = useState("");
	const [error, setError] = useState<string | null>(null);
	const isFull = bill.people.length >= MAX_PEOPLE;

	const add = (event: FormEvent) => {
		event.preventDefault();
		const name = draft.trim();
		if (!name) {
			return;
		}
		if (isNameTaken(bill, name)) {
			setError(messages.bills.personTaken);
			return;
		}
		onChange(addPerson(bill, name));
		setDraft("");
		setError(null);
		// The + button takes focus on tap; give it back so the next name flows.
		inputRef.current?.focus();
	};

	const remove = (person: Person) => {
		if (isInAnExpense(bill, person.id)) {
			setError(
				interpolate(messages.bills.personInExpense, { name: person.name }),
			);
			return;
		}
		onChange(removePerson(bill, person.id));
		setError(null);
	};

	return (
		<section className="flex flex-col gap-3">
			<div className="flex items-baseline gap-2">
				<h2 className="font-bold text-lg">{messages.bills.peopleTitle}</h2>
				<span className="font-bold text-muted-foreground text-sm">
					{plural(lang, bill.people.length, messages.bills.peopleCount)}
				</span>
			</div>

			{bill.people.length > 0 ? (
				<ul className="flex flex-wrap gap-2">
					{bill.people.map((person, index) => (
						<PlayerChip
							key={person.id}
							name={person.name}
							onRemove={() => remove(person)}
							removeLabel={interpolate(messages.bills.removePerson, {
								name: person.name,
							})}
							seat={index}
						/>
					))}
				</ul>
			) : (
				<p className="text-muted-foreground">{messages.bills.peopleEmpty}</p>
			)}

			<form className="flex gap-2" noValidate onSubmit={add}>
				<label className="sr-only" htmlFor="new-person">
					{messages.bills.personLabel}
				</label>
				<Input
					aria-describedby={error ? "people-error" : undefined}
					aria-invalid={error !== null}
					autoComplete="off"
					className="h-13 flex-1 rounded-xl px-4"
					disabled={isFull}
					enterKeyHint="done"
					id="new-person"
					maxLength={MAX_NAME}
					onChange={(event) => setDraft(event.target.value)}
					placeholder={messages.bills.personPlaceholder}
					ref={inputRef}
					value={draft}
				/>
				<Button
					aria-label={messages.bills.addPerson}
					className="size-13 rounded-xl"
					disabled={isFull}
					size="icon"
					type="submit"
					variant="sticker"
				>
					<PlusIcon aria-hidden="true" />
				</Button>
			</form>

			{error ? (
				<p
					className="font-bold text-destructive text-sm"
					id="people-error"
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
		</section>
	);
};
