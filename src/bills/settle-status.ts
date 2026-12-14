import type { Bill } from "@/bills/contract";
import {
	getPendingTransfers,
	getTransfers,
	type Split,
} from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, plural } from "@/i18n";

/** One line on where the settling stands. */
export const settleStatus = ({
	bill,
	split,
	lang,
}: {
	bill: Bill;
	split: Split;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	const transfers = getTransfers(bill, split);
	const pending = getPendingTransfers(bill, transfers).length;

	if (bill.settledAt !== undefined) {
		return messages.bills.settledNow;
	}
	if (split.missing > 0) {
		return messages.bills.shortStatus;
	}
	if (transfers.length === 0) {
		return messages.bills.noTransfers;
	}
	// A reopened bill can have every payment marked and still be open.
	if (pending === 0) {
		return messages.bills.allMarked;
	}
	if (pending === transfers.length) {
		return plural(lang, transfers.length, messages.bills.settleBody);
	}
	return plural(lang, pending, messages.bills.settlePending);
};
