import { billMoney } from "@/bills/bill-money";
import type { Adjust, Bill } from "@/bills/contract";
import { billParticipants, findPerson } from "@/bills/people";
import type { Balance, Reason, Transfer } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";

/** "máx. $40.000" or "+$20.000" next to a name; nothing for the fair part. */
export const adjustLine = ({
	bill,
	adjust,
	lang,
}: {
	bill: Bill;
	adjust: Adjust | undefined;
	lang: Locale;
}): string | undefined => {
	if (!adjust) {
		return undefined;
	}
	const messages = getMessages(lang);
	const amount = billMoney(bill, lang)(adjust.amount);
	return interpolate(
		adjust.mode === "cap" ? messages.bills.chipCap : messages.bills.chipExtra,
		{ amount },
	);
};

/** The toast after "Listo": what someone puts in from now on. */
export const savedLine = ({
	bill,
	name,
	adjust,
	lang,
}: {
	bill: Bill;
	name: string;
	adjust: Adjust | undefined;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	if (!adjust) {
		return interpolate(messages.bills.savedFair, { name });
	}
	return interpolate(
		adjust.mode === "cap" ? messages.bills.savedCap : messages.bills.savedExtra,
		{ name, amount: billMoney(bill, lang)(adjust.amount) },
	);
};

/** Whose part a host pays: up to two names, then "Ana, Beto y 2 más". */
export const companionsLine = ({
	names,
	lang,
}: {
	names: string[];
	lang: Locale;
}): string =>
	interpolate(getMessages(lang).bills.cardWith, {
		names: shortList({ names, lang }),
	});

/** Up to two names, then "Ana, Beto y 2 más": a long list wraps the narrow columns it sits in. */
const shortList = ({
	names,
	lang,
}: {
	names: string[];
	lang: Locale;
}): string =>
	names.length <= 2
		? formatList(lang, names)
		: // A comma, not "y": the "y N más" that follows closes the list.
			interpolate(getMessages(lang).bills.cardWithMore, {
				names: names.slice(0, 2).join(", "),
				count: names.length - 2,
			});

/** Why a limit or an extra moved someone's part, as one line. */
export const reasonText = ({
	bill,
	reason,
	lang,
}: {
	bill: Bill;
	reason: Reason;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	const names = (ids: string[]) =>
		formatList(
			lang,
			ids.map((id) => findPerson(bill, id).name),
		);
	switch (reason.kind) {
		case "capOwn":
			return interpolate(messages.bills.reasonCapOwn, {
				amount: billMoney(bill, lang)(reason.limit),
			});
		case "extraOwn":
			return reason.isPartial
				? messages.bills.reasonExtraPartial
				: messages.bills.reasonExtraOwn;
		case "capOthers":
			return interpolate(messages.bills.reasonCapOthers, {
				names: names(reason.personIds),
			});
		case "extraOthers":
			return interpolate(
				plural(lang, reason.personIds.length, messages.bills.reasonExtraOthers),
				{ names: names(reason.personIds) },
			);
	}
};

/** One expense in someone's breakdown: their part, or that they weren't in it. */
export type ShareRow = { expenseId: string; name: string } & (
	| {
			isIn: true;
			/** "entre 4", or for a host "Oscar, Laura y 2 más, entre 7". */
			detail: string;
			/** What each of their heads pays. */
			each: number;
			/** How many heads of theirs: them and their companions in it. */
			heads: number;
			amount: number;
	  }
	| { isIn: false }
);

/** Every expense of the bill, with someone's part of it, in expense order. */
export const shareRows = ({
	bill,
	balance: { personId, parts },
	lang,
}: {
	bill: Bill;
	balance: Pick<Balance, "personId" | "parts">;
	lang: Locale;
}): ShareRow[] => {
	const messages = getMessages(lang);
	const everyone = billParticipants(bill);
	return bill.expenses.map(({ id, name, participantIds }): ShareRow => {
		const part = parts.find(({ expenseId }) => expenseId === id);
		if (!part) {
			return { expenseId: id, name, isIn: false };
		}
		const count = participantIds.length;
		const isOnlyThem =
			part.participantIds.length === 1 && part.participantIds[0] === personId;
		const names = everyone
			.filter((participant) => part.participantIds.includes(participant.id))
			.map((participant) => participant.name);
		const detail = isOnlyThem
			? interpolate(messages.bills.partAmong, { count })
			: interpolate(messages.bills.partWith, {
					names: shortList({ names, lang }),
					count,
				});
		return {
			expenseId: id,
			name,
			isIn: true,
			detail,
			// Leftover units make heads differ by one at most, so the rounded mean is each one's part.
			each: Math.round(part.amount / part.participantIds.length),
			heads: part.participantIds.length,
			amount: part.amount,
		};
	});
};

/** One transfer under someone's breakdown: "A Ana" or "De Caro (ya pagó)", and how much. */
export type TransferRow = { key: string; label: string; amount: number };

/**
 * Who someone settles with, one row per transfer in settling order. The paid
 * marks only show while some are still open; once all are, the line above
 * says so.
 */
export const transferRows = ({
	bill,
	personId,
	transfers,
	lang,
}: {
	bill: Bill;
	personId: string;
	transfers: Transfer[];
	lang: Locale;
}): TransferRow[] => {
	const messages = getMessages(lang);
	const own = ownTransfers({ transfers, personId });
	const isPaid = (transfer: Transfer) =>
		bill.paidTransfers.includes(transfer.key);
	const isAllPaid = own.every(isPaid);
	return own.map((transfer) => {
		const isPayer = transfer.fromId === personId;
		const other = isPayer ? transfer.toId : transfer.fromId;
		const label = interpolate(
			isPayer ? messages.bills.transferTo : messages.bills.transferFrom,
			{ name: findPerson(bill, other).name },
		);
		return {
			key: transfer.key,
			label:
				isPaid(transfer) && !isAllPaid
					? interpolate(messages.bills.transferDone, { transfer: label })
					: label,
			amount: transfer.amount,
		};
	});
};

/**
 * Where someone ends up: their whole balance, which never moves with the
 * marks, and what is still pending while only some of their transfers are
 * marked. Once all are, the label says it is done. "Queda a paz y salvo",
 * with no amount, for someone already even.
 */
export const settleTotal = ({
	bill,
	personId,
	balance,
	transfers,
	lang,
}: {
	bill: Bill;
	personId: string;
	balance: number;
	transfers: Transfer[];
	lang: Locale;
}): { label: string; amount: number; pending: number } => {
	const messages = getMessages(lang);
	const pending = ownTransfers({ transfers, personId })
		.filter((transfer) => !bill.paidTransfers.includes(transfer.key))
		.reduce((sum, transfer) => sum + transfer.amount, 0);
	const isDone = pending === 0;
	const amount = Math.abs(balance);
	// Nothing marked yet: the total already says it all.
	const shownPending = pending < amount ? pending : 0;
	if (balance > 0) {
		const label = isDone ? messages.bills.gotBack : messages.bills.getsBack;
		return { label, amount, pending: shownPending };
	}
	if (balance < 0) {
		const label = isDone ? messages.bills.alreadyPaid : messages.bills.hasToPay;
		return { label, amount, pending: shownPending };
	}
	return { label: messages.bills.allEven, amount: 0, pending: 0 };
};

const ownTransfers = ({
	transfers,
	personId,
}: {
	transfers: Transfer[];
	personId: string;
}): Transfer[] =>
	transfers.filter(
		(transfer) => transfer.fromId === personId || transfer.toId === personId,
	);
