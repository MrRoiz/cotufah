import { PlusIcon } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";

import { MAX_NAME } from "@/bills/contract";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";

/**
 * One name and its "+ Sumar" button: type, Enter, next. The parent decides
 * whether the name goes in, and owns the error shown under the field.
 */
export const NameField = ({
	id,
	label,
	placeholder,
	addText,
	error,
	fullNote,
	onAdd,
}: {
	id: string;
	label: string;
	placeholder: string;
	addText: string;
	error: string | null;
	/** Shown, and the field disabled, when the bill takes nobody else. */
	fullNote: string | null;
	/** Whether the name went in; a refused one stays typed for fixing. */
	onAdd: (name: string) => boolean;
}) => {
	const inputRef = useRef<HTMLInputElement>(null);
	const [draft, setDraft] = useState("");
	const errorId = `${id}-error`;
	const isFull = fullNote !== null;

	const add = (event: FormEvent) => {
		event.preventDefault();
		const name = draft.trim();
		if (!name || !onAdd(name)) {
			return;
		}
		setDraft("");
		// The + button takes focus on tap; give it back so the next name flows.
		inputRef.current?.focus();
	};

	return (
		<>
			<form className="flex gap-2" noValidate onSubmit={add}>
				<label className="sr-only" htmlFor={id}>
					{label}
				</label>
				<Input
					aria-describedby={error ? errorId : undefined}
					aria-invalid={error !== null}
					autoComplete="off"
					className="h-12 min-w-0 flex-1 rounded-xl px-4"
					disabled={isFull}
					enterKeyHint="done"
					id={id}
					maxLength={MAX_NAME}
					onChange={(event) => setDraft(event.target.value)}
					placeholder={placeholder}
					ref={inputRef}
					value={draft}
				/>
				<Button
					className="sticker-press h-12 rounded-xl border-foreground bg-card px-3.5 font-extrabold shadow-sticker-sm"
					disabled={isFull}
					type="submit"
					variant="outline"
				>
					<PlusIcon aria-hidden="true" />
					{addText}
				</Button>
			</form>

			{error ? (
				<p
					className="font-bold text-destructive text-sm"
					id={errorId}
					role="alert"
				>
					{error}
				</p>
			) : null}
			{fullNote ? (
				<p className="text-muted-foreground text-sm">{fullNote}</p>
			) : null}
		</>
	);
};
