import { useMemo, useState } from "react";

import { adjustProblem, setAdjust } from "@/bills/bill-edits";
import type { Adjust, Bill } from "@/bills/contract";
import { formatAmountInput, parseAmount } from "@/bills/money";
import { extraMax, getBudget } from "@/bills/settlement";
import type { Locale } from "@/config/app";

export type DraftMode = "fair" | Adjust["mode"];

/**
 * What someone puts in, while it is being typed. Nothing reaches the bill
 * until the screen saves `nextBill`: the live checks (the most they can put
 * in, the shared counter) run on the draft instead. It reads the saved mode
 * once, so mount it per person (keyed by their id).
 */
export const useAdjustDraft = ({
	bill,
	personId,
	lang,
}: {
	bill: Bill;
	personId: string;
	lang: Locale;
}) => {
	const saved = bill.people.find((person) => person.id === personId)?.adjust;
	const [mode, setModeState] = useState<DraftMode>(saved?.mode ?? "fair");
	const savedText = saved
		? formatAmountInput({
				amount: saved.amount,
				currency: bill.currency,
				locale: lang,
			})
		: "";
	const [amountText, setAmountText] = useState(savedText);
	const amount = parseAmount(amountText, bill.currency);
	const problem = adjustProblem({
		bill,
		personId,
		adjust: mode === "fair" ? undefined : { mode, amount },
	});
	const adjust =
		mode === "fair" || amount === null ? undefined : { mode, amount };
	const nextBill = setAdjust({ bill, personId, adjust });
	// While a limit is being typed it counts as zero, so the counter stays put.
	const counted =
		mode === "cap" && amount === null
			? {
					...bill,
					people: bill.people.map((person) =>
						person.id === personId
							? { ...person, adjust: { mode, amount: 0 } }
							: person,
					),
				}
			: nextBill;
	// Typing doesn't change it: it counts as if they had switched already.
	const max = useMemo(() => extraMax(bill, personId), [bill, personId]);

	const setMode = (next: DraftMode) => {
		// A cap and an extra mean different things: start the amount afresh,
		// unless it is the mode that is already saved.
		if (next !== mode) {
			setAmountText(next === saved?.mode ? savedText : "");
		}
		setModeState(next);
	};

	return {
		mode,
		amount,
		amountText,
		setMode,
		setAmountText,
		max,
		problem,
		canSave: problem === null,
		budget: getBudget(counted),
		/** What "Listo" saves, and the bill with it. */
		adjust,
		nextBill,
	};
};

export type AdjustDraft = ReturnType<typeof useAdjustDraft>;
