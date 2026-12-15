import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { formatDay } from "@/bills/format-day";
import type { Balance, Transfer } from "@/bills/settlement";
import {
	reasonText,
	settleTotal,
	shareRows,
	transferRows,
} from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/** A label and an amount, ready to print. */
export type ReceiptLine = { key: string; label: string; amount: string };

/** A section's heading and its lines: "Pagó $100.000", then one per expense. */
export type ReceiptSection = {
	label: string;
	amount: string;
	lines: ReceiptLine[];
};

/** One expense under "Le tocó": its part, or that they weren't in it. */
export type ReceiptShareRow = { key: string; name: string } & (
	| {
			isIn: true;
			/** "$100.000 entre 3". */
			detail: string;
			/** What each head pays: "$10.000", "≈ $33.333" or "$10.000 ×2". */
			each: string;
			amount: string;
	  }
	| { isIn: false; note: string }
);

/** A limit or an extra that moved their part, with its signed amount. */
export type ReceiptReason = ReceiptLine & { isCap: boolean };

/**
 * Someone's numbers as printed text, the one source for both the receipt on
 * screen and the image that gets shared: what they paid, their part of each
 * expense and why it moved, and who they settle with (left out while the
 * limits don't cover the bill).
 */
export type Receipt = {
	title: string;
	subtitle: string;
	paid: ReceiptSection;
	share: {
		label: string;
		amount: string;
		rows: ReceiptShareRow[];
		reasons: ReceiptReason[];
	};
	settle: (ReceiptSection & { pending: ReceiptLine | null }) | null;
	thanks: string;
};

export const getReceipt = ({
	bill,
	balance,
	transfers,
	name,
	lang,
	isShort,
}: {
	bill: Bill;
	balance: Balance;
	transfers: Transfer[];
	name: string;
	lang: Locale;
	/** No balances while the limits don't cover the bill. */
	isShort: boolean;
}): Receipt => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const subtitle = `${interpolate(messages.bills.receiptFor, { name })} · ${formatDay(bill.createdAt, lang)}`;

	return {
		title: bill.name,
		subtitle,
		paid: {
			label: messages.bills.columnPaid,
			amount: money(balance.paid),
			lines: paymentLines({ bill, personId: balance.personId, lang }),
		},
		share: {
			label: messages.bills.columnShare,
			amount: money(balance.share),
			rows: receiptShareRows({ bill, balance, lang }),
			reasons: balance.reasons.map((reason) => ({
				key: reason.kind,
				label: reasonText({ bill, reason, lang }),
				amount: `${reason.amount < 0 ? "−" : "+"}${money(Math.abs(reason.amount))}`,
				isCap: reason.kind === "capOwn" || reason.kind === "capOthers",
			})),
		},
		settle: isShort ? null : settleSection({ bill, balance, transfers, lang }),
		thanks: messages.bills.receiptThanks,
	};
};

/** Each expense they put money down for, or one line saying they paid none. */
const paymentLines = ({
	bill,
	personId,
	lang,
}: {
	bill: Bill;
	personId: string;
	lang: Locale;
}): ReceiptLine[] => {
	const money = billMoney(bill, lang);
	const payments = bill.expenses.flatMap((expense) =>
		expense.payments
			.filter((payment) => payment.personId === personId)
			.map((payment) => ({
				key: expense.id,
				label: expense.name,
				amount: money(payment.amount),
			})),
	);
	if (payments.length > 0) {
		return payments;
	}
	return [
		{ key: "none", label: getMessages(lang).bills.paidNothing, amount: "" },
	];
};

const receiptShareRows = ({
	bill,
	balance,
	lang,
}: {
	bill: Bill;
	balance: Balance;
	lang: Locale;
}): ReceiptShareRow[] => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	return shareRows({ bill, balance, lang }).map((row): ReceiptShareRow => {
		if (!row.isIn) {
			return {
				key: row.expenseId,
				name: row.name,
				isIn: false,
				note: messages.bills.notInExpense,
			};
		}
		const each = row.isEachExact
			? money(row.each)
			: interpolate(messages.bills.approxAmount, { amount: money(row.each) });
		return {
			key: row.expenseId,
			name: row.name,
			isIn: true,
			detail: row.detail,
			each:
				row.heads > 1
					? interpolate(messages.bills.eachTimes, { each, count: row.heads })
					: each,
			amount: money(row.amount),
		};
	});
};

const settleSection = ({
	bill,
	balance,
	transfers,
	lang,
}: {
	bill: Bill;
	balance: Balance;
	transfers: Transfer[];
	lang: Locale;
}): ReceiptSection & { pending: ReceiptLine | null } => {
	const money = billMoney(bill, lang);
	const { personId } = balance;
	const total = settleTotal({
		bill,
		personId,
		balance: balance.balance,
		transfers,
		lang,
	});
	const lines = transferRows({ bill, personId, transfers, lang }).map(
		(row) => ({ key: row.key, label: row.label, amount: money(row.amount) }),
	);
	const pending =
		total.pending > 0
			? {
					key: "pending",
					label: getMessages(lang).bills.pending,
					amount: money(total.pending),
				}
			: null;
	return {
		label: total.label,
		amount: total.amount === 0 ? "" : money(total.amount),
		lines,
		pending,
	};
};
