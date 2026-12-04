import { useState } from "react";

import {
	findInExpense,
	isNameTaken,
	removePerson,
	renamePerson,
} from "@/bills/bill-edits";
import { CompanionsField } from "@/bills/components/companions-field";
import { type Bill, MAX_NAME, type Person } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";

/**
 * One of the crew: their name, who they pay for, and leaving the bill, which
 * takes their companions along. Every change saves straight to the bill.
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
	onChange: (bill: Bill) => void;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	// The field keeps what is typed; the bill only takes a name that is valid.
	const [name, setName] = useState(person.name);
	const [nameError, setNameError] = useState<string | null>(null);
	const [removeError, setRemoveError] = useState<string | null>(null);
	const companionNames = person.companions.map((companion) => companion.name);
	const companionList = formatList(lang, companionNames);

	const rename = (value: string) => {
		setName(value);
		const trimmed = value.trim();
		const isSame =
			trimmed.toLocaleLowerCase() === person.name.toLocaleLowerCase();
		if (!trimmed) {
			return;
		}
		if (!isSame && isNameTaken(bill, trimmed)) {
			setNameError(messages.bills.personTaken);
			return;
		}
		onChange(renamePerson({ bill, personId: person.id, name: trimmed }));
		setNameError(null);
	};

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
						{person.name}
					</SheetTitle>
					<SheetDescription className="sr-only">
						{interpolate(messages.bills.companionsBody, { name: person.name })}
					</SheetDescription>
				</SheetHeader>

				<div className="flex flex-col gap-5 px-4 pb-4">
					<div className="flex flex-col gap-1.5">
						<label className="font-extrabold" htmlFor="person-name">
							{messages.bills.personLabel}
						</label>
						<Input
							aria-describedby={nameError ? "person-name-error" : undefined}
							aria-invalid={nameError !== null}
							className="h-12 rounded-xl px-4 font-bold"
							id="person-name"
							maxLength={MAX_NAME}
							onChange={(event) => rename(event.target.value)}
							value={name}
						/>
						{nameError ? (
							<p
								className="font-bold text-destructive text-sm"
								id="person-name-error"
								role="alert"
							>
								{nameError}
							</p>
						) : null}
					</div>

					<CompanionsField
						bill={bill}
						host={person}
						lang={lang}
						onChange={onChange}
						seat={seat}
					/>

					<p className="flex flex-col gap-0.5 rounded-xl bg-muted p-3">
						<strong className="font-extrabold">
							{companionNames.length === 0
								? interpolate(messages.bills.companionsNone, {
										name: person.name,
									})
								: interpolate(messages.bills.paysFor, {
										name: person.name,
										count: companionNames.length + 1,
										names: companionList,
									})}
						</strong>
						<span className="text-muted-foreground text-sm">
							{messages.bills.companionsPerExpense}
						</span>
					</p>

					{removeError ? (
						<p className="font-bold text-destructive text-sm" role="alert">
							{removeError}
						</p>
					) : null}
					<button
						className="min-h-12 self-start font-bold text-destructive"
						onClick={remove}
						type="button"
					>
						{companionNames.length === 0
							? interpolate(messages.bills.removePerson, { name: person.name })
							: interpolate(messages.bills.removeWithCompanions, {
									name: person.name,
									names: companionList,
								})}
					</button>
				</div>

				<div className="border-border border-t-2 px-4 pt-3 pb-4">
					<Button
						className="w-full"
						onClick={onClose}
						size="lg"
						type="button"
						variant="sticker"
					>
						{messages.bills.companionsDone}
					</Button>
				</div>
			</SheetContent>
		</Sheet>
	);
};
