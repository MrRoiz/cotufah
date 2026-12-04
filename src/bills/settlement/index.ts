import type { Bill, Expense } from "@/bills/contract";
import { billParticipants, type Participant } from "@/bills/people";

export type Balance = {
	personId: string;
	/** Everything this person put down. */
	paid: number;
	/** Their part of the expenses they joined, plus their companions'. */
	share: number;
	/** How much of `share` is for their companions. */
	coveredShare: number;
	/** `paid - share`: positive gets money back, negative owes it. */
	balance: number;
};

export type Transfer = {
	fromId: string;
	toId: string;
	amount: number;
	/** Stable while the transfer is the same, so a "paid" mark can follow it. */
	key: string;
};

export const expenseTotal = (expense: Expense): number =>
	expense.payments.reduce((sum, payment) => sum + payment.amount, 0);

export const billTotal = (bill: Bill): number =>
	bill.expenses.reduce((sum, expense) => sum + expenseTotal(expense), 0);

/**
 * Splits an amount in equal integer parts. The units left over go one each to
 * the first participants, so the parts always add up to the amount and the
 * same bill always splits the same way.
 */
export const splitAmount = (amount: number, count: number): number[] => {
	const base = Math.floor(amount / count);
	const remainder = amount - base * count;
	return Array.from({ length: count }, (_, index) =>
		index < remainder ? base + 1 : base,
	);
};

/** One expense's split: each participant's part, in participant order. */
export const splitExpense = (
	bill: Bill,
	{ participantIds, total }: { participantIds: string[]; total: number },
): { participant: Participant; amount: number }[] => {
	const participants = billParticipants(bill).filter((participant) =>
		participantIds.includes(participant.id),
	);
	const amounts = splitAmount(total, participants.length);
	return participants.map((participant, index) => ({
		participant,
		amount: amounts[index] ?? 0,
	}));
};

/** A host who pays for companions in one expense, and what they put in. */
export type Cover = {
	hostId: string;
	companionNames: string[];
	/** Whether the host shares the expense too, or only pays for others. */
	isHostIn: boolean;
	/** The host's whole part: their own, if they are in, plus their companions'. */
	amount: number;
};

/** One entry per host with a companion in the expense, in people order. */
export const getCovers = (
	bill: Bill,
	split: { participantIds: string[]; total: number },
): Cover[] => {
	const covers = new Map<string, Cover>();
	const parts = splitExpense(bill, split);

	for (const { participant } of parts) {
		if (participant.isCompanion && !covers.has(participant.hostId)) {
			covers.set(participant.hostId, {
				hostId: participant.hostId,
				companionNames: [],
				isHostIn: split.participantIds.includes(participant.hostId),
				amount: 0,
			});
		}
	}

	for (const { participant, amount } of parts) {
		const cover = covers.get(participant.hostId);
		if (!cover) {
			continue;
		}
		cover.amount += amount;
		if (participant.isCompanion) {
			cover.companionNames.push(participant.name);
		}
	}

	return [...covers.values()];
};

/**
 * Each expense split among its own participants. A companion's part lands on
 * their host: companions never pay and never get paid.
 */
export const getBalances = (bill: Bill): Balance[] => {
	const balances = new Map<string, Balance>(
		bill.people.map((person) => [
			person.id,
			{ personId: person.id, paid: 0, share: 0, coveredShare: 0, balance: 0 },
		]),
	);

	for (const expense of bill.expenses) {
		for (const payment of expense.payments) {
			const payer = balances.get(payment.personId);
			if (payer) {
				payer.paid += payment.amount;
			}
		}

		const parts = splitExpense(bill, {
			participantIds: expense.participantIds,
			total: expenseTotal(expense),
		});
		for (const { participant, amount } of parts) {
			const host = balances.get(participant.hostId);
			if (!host) {
				continue;
			}
			host.share += amount;
			if (participant.isCompanion) {
				host.coveredShare += amount;
			}
		}
	}

	return [...balances.values()].map((entry) => ({
		...entry,
		balance: entry.paid - entry.share,
	}));
};

export const transferKey = ({
	fromId,
	toId,
	amount,
}: Omit<Transfer, "key">): string => `${fromId}>${toId}:${amount}`;

/**
 * Greedy settling: the biggest debtor pays the biggest creditor until one of
 * them is even, then the next. Ties keep the bill's people order, so the same
 * balances always give the same transfers. It needs at most one transfer
 * fewer than the people involved.
 */
const settleDebts = (balances: Balance[]): Transfer[] => {
	const byAmount = (first: { amount: number }, second: { amount: number }) =>
		second.amount - first.amount;
	const creditors = balances
		.filter((entry) => entry.balance > 0)
		.map((entry) => ({ id: entry.personId, amount: entry.balance }))
		.sort(byAmount);
	const debtors = balances
		.filter((entry) => entry.balance < 0)
		.map((entry) => ({ id: entry.personId, amount: -entry.balance }))
		.sort(byAmount);

	const transfers: Transfer[] = [];
	let creditorIndex = 0;
	let debtorIndex = 0;

	while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
		const creditor = creditors[creditorIndex];
		const debtor = debtors[debtorIndex];
		if (!creditor || !debtor) {
			break;
		}

		const amount = Math.min(creditor.amount, debtor.amount);
		const transfer = { fromId: debtor.id, toId: creditor.id, amount };
		transfers.push({ ...transfer, key: transferKey(transfer) });

		creditor.amount -= amount;
		debtor.amount -= amount;
		if (creditor.amount === 0) {
			creditorIndex += 1;
		}
		if (debtor.amount === 0) {
			debtorIndex += 1;
		}
	}

	return transfers;
};

export const getTransfers = (bill: Bill): Transfer[] =>
	settleDebts(getBalances(bill));

/** Transfers nobody has marked as paid yet; none left settles the bill. */
export const getPendingTransfers = (
	bill: Bill,
	transfers: Transfer[] = getTransfers(bill),
): Transfer[] =>
	transfers.filter((transfer) => !bill.paidTransfers.includes(transfer.key));
