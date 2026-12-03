import type { Bill } from "@/bills/contract";
import { getPendingTransfers, getTransfers } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, plural } from "@/i18n";

/** One line on where the settling stands. */
export const settleStatus = ({
	bill,
	lang,
}: {
	bill: Bill;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	const transfers = getTransfers(bill);
	const pending = getPendingTransfers(bill, transfers).length;

	if (bill.settledAt !== undefined) {
		return messages.bills.settledNow;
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
