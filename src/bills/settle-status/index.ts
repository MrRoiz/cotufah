import { isFrozen } from "@/bills/bill-edits";
import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import {
	billTotal,
	getPendingTransfers,
	getSplit,
	getTransfers,
	type Split,
} from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";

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
	// Bills reopened by an older version (it had a reopen button) can have
	// every payment marked and still be open; they still show up in saved bills.
	if (pending === 0) {
		return messages.bills.allMarked;
	}
	if (pending === transfers.length) {
		return plural(lang, transfers.length, messages.bills.settleBody);
	}
	return plural(lang, pending, messages.bills.settlePending);
};

/**
 * Under the bill's settle button: the total and the transfers, how much the
 * limits leave uncovered (there are no transfers then), or how many payments
 * are made once the first is marked.
 */
export const settleLine = ({
	bill,
	split = getSplit(bill),
	lang,
}: {
	bill: Bill;
	/** The split, when the screen already has it. */
	split?: Split;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	if (bill.expenses.length === 0) {
		return messages.bills.nothingToSettle;
	}
	const money = billMoney(bill, lang);
	const total = money(billTotal(bill));
	if (split.missing > 0) {
		return interpolate(messages.bills.shortSummary, {
			total,
			missing: money(split.missing),
		});
	}
	const transfers = getTransfers(bill, split);
	if (isFrozen(bill)) {
		return interpolate(messages.bills.frozenSummary, {
			total,
			done: transfers.length - getPendingTransfers(bill, transfers).length,
			count: transfers.length,
		});
	}
	return interpolate(messages.bills.settleSummary, {
		total,
		transfers: plural(lang, transfers.length, messages.bills.transferCount),
	});
};
