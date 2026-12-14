import { useState } from "react";

import type { Bill } from "@/bills/contract";
import { useSavedBills } from "@/bills/hooks/use-saved-bills";
import { writeError } from "@/bills/write-error";
import type { Locale } from "@/config/app";

/**
 * One stored bill and the way to change it. Every change is saved as it
 * happens; a failed write shows as `error` until the next one lands.
 */
export const useSavedBill = ({
	billId,
	lang,
}: {
	billId: string;
	lang: Locale;
}) => {
	const { bills, save } = useSavedBills();
	const [error, setError] = useState<string | null>(null);
	const bill = bills.find((candidate) => candidate.id === billId);

	/** Whether it was written, so a screen only says "saved" when it was. */
	const update = (next: Bill): boolean => {
		const failure = save(next);
		setError(failure ? writeError(failure, lang) : null);
		return failure === null;
	};

	return { bill, update, error };
};
