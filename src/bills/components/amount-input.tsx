import type * as React from "react";
import { useLayoutEffect, useReducer, useRef } from "react";

import {
	amountInputMode,
	asDecimalMark,
	type Currency,
	formatPastedAmount,
	formatTypedAmount,
} from "@/bills/money";
import type { Locale } from "@/config/app";
import { Input } from "@/ui/input";

/**
 * An amount field that groups thousands as it is typed ("1.250.000" in
 * Spanish, "1,250,000" in English). A "." or "," typed by hand is the
 * decimal point, whatever the keyboard offers; a paste is read like any
 * amount. The caret keeps the same digits to its right, so typing or deleting
 * mid-number doesn't throw it to the end.
 */
export const AmountInput = ({
	currency,
	lang,
	value,
	onValueChange,
	...props
}: Omit<
	React.ComponentProps<typeof Input>,
	"value" | "onChange" | "inputMode"
> & {
	currency: Currency;
	lang: Locale;
	value: string;
	onValueChange: (text: string) => void;
}) => {
	const ref = useRef<HTMLInputElement>(null);
	const nextCaret = useRef<number | null>(null);
	// An edit that leaves the text as it was (a backspace over a mark) changes
	// no state, so this redraw is what puts the caret back.
	const [, redraw] = useReducer((count: number) => count + 1, 0);

	// After React shows the grouped text, put the caret back among the same digits.
	useLayoutEffect(() => {
		const caret = nextCaret.current;
		const input = ref.current;
		nextCaret.current = null;
		if (caret !== null && input !== null && input === document.activeElement) {
			input.setSelectionRange(caret, caret);
		}
	});

	const change = (event: React.ChangeEvent<HTMLInputElement>) => {
		const typed = event.target.value;
		const caret = event.target.selectionStart ?? typed.length;
		const native =
			event.nativeEvent instanceof InputEvent ? event.nativeEvent : null;
		const isPaste = native?.inputType === "insertFromPaste";
		// Only a mark that was just typed: a deletion can leave a group mark there.
		const isTypedMark = native?.data === "." || native?.data === ",";
		const text = isTypedMark
			? asDecimalMark({ text: typed, at: caret - 1, currency, locale: lang })
			: typed;
		const shown = isPaste
			? formatPastedAmount({ text, currency, locale: lang })
			: formatTypedAmount({ text, currency, locale: lang });
		nextCaret.current = caretBefore({
			text: shown,
			digitsAfter: countDigits(typed.slice(caret)),
		});
		if (shown === value) {
			redraw();
		}
		onValueChange(shown);
	};

	return (
		<Input
			{...props}
			inputMode={amountInputMode(currency)}
			onChange={change}
			ref={ref}
			value={value}
		/>
	);
};

const countDigits = (text: string): number => text.replace(/\D/g, "").length;

const isDigit = (character: string | undefined): boolean =>
	character !== undefined && /\d/.test(character);

/**
 * Where the caret goes so that `digitsAfter` digits are left to its right:
 * right after the digit before them, so a backspace deletes a digit rather
 * than a mark that would only come back.
 */
const caretBefore = ({
	text,
	digitsAfter,
}: {
	text: string;
	digitsAfter: number;
}): number => {
	if (digitsAfter === 0) {
		return text.length;
	}
	let seen = 0;
	let index = text.length;
	while (index > 0 && seen < digitsAfter) {
		index -= 1;
		if (isDigit(text[index])) {
			seen += 1;
		}
	}
	while (index > 0 && !isDigit(text[index - 1])) {
		index -= 1;
	}
	return index;
};
