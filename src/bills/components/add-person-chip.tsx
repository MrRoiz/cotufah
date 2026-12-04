import { PlusIcon } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { MAX_NAME } from "@/bills/contract";

/**
 * The "+ Agregar" chip at the end of the crew, or a wide "+ Agregar persona"
 * button while the crew is empty. Tapping it turns it into a name field that
 * stays open for the next name; leaving it empty folds it.
 */
export const AddPersonChip = ({
	text,
	wideText,
	label,
	placeholder,
	errorId,
	hasError,
	isAlone,
	onAdd,
}: {
	text: string;
	/** What the wide button says while nobody is in the crew yet. */
	wideText: string;
	label: string;
	placeholder: string;
	errorId: string;
	hasError: boolean;
	/** Nobody is in the crew yet, so it is the section's one wide button. */
	isAlone: boolean;
	/** Whether the name went in; a refused one stays typed for fixing. */
	onAdd: (name: string) => boolean;
}) => {
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	// A tap asked for the field, so the keyboard comes up with it.
	useEffect(() => {
		if (isOpen) {
			inputRef.current?.focus();
		}
	}, [isOpen]);

	const add = (event: FormEvent) => {
		event.preventDefault();
		const name = draft.trim();
		if (name && onAdd(name)) {
			setDraft("");
		}
	};

	const foldWhenEmpty = () => {
		if (!draft.trim()) {
			setIsOpen(false);
		}
	};

	if (!isOpen) {
		return (
			<li className={isAlone ? "w-full" : undefined}>
				<button
					className={
						isAlone
							? "flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-input border-dashed px-4 font-extrabold text-muted-foreground"
							: "flex min-h-12 items-center gap-1.5 rounded-full border-2 border-input border-dashed px-3.5 font-bold text-muted-foreground"
					}
					onClick={() => setIsOpen(true)}
					type="button"
				>
					<PlusIcon
						aria-hidden="true"
						className={isAlone ? "size-5" : "size-4"}
						strokeWidth={2.5}
					/>
					{isAlone ? wideText : text}
				</button>
			</li>
		);
	}

	return (
		<li className="w-full">
			<form noValidate onSubmit={add}>
				<label className="sr-only" htmlFor="new-person">
					{label}
				</label>
				<input
					aria-describedby={hasError ? errorId : undefined}
					aria-invalid={hasError}
					autoComplete="off"
					className="h-12 w-full rounded-full border-2 border-foreground border-dashed bg-card px-4 font-bold text-base outline-none placeholder:font-normal placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					enterKeyHint="done"
					id="new-person"
					maxLength={MAX_NAME}
					onBlur={foldWhenEmpty}
					onChange={(event) => setDraft(event.target.value)}
					placeholder={placeholder}
					ref={inputRef}
					value={draft}
				/>
			</form>
		</li>
	);
};
