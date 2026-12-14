import type { Adjust, Bill, Expense } from "@/bills/contract";
import { billParticipants, type Participant } from "@/bills/people";

/**
 * Why a person's part moved away from the fair one, as signed amounts that
 * add up to `share - fairShare`. The other people are named by id, in people
 * order.
 */
export type Reason =
	/** Their limit trimmed their part (negative). */
	| { kind: "capOwn"; amount: number; limit: number }
	/** What they put in on top (zero or more). `isPartial` when the others owed less. */
	| { kind: "extraOwn"; amount: number; isPartial: boolean }
	/** Their part of what others' limits left uncovered (positive). */
	| { kind: "capOthers"; amount: number; personIds: string[] }
	/** What others' extras took off their part (negative). */
	| { kind: "extraOthers"; amount: number; personIds: string[] };

/** Someone's part of one expense: theirs and their companions', before any adjust. */
export type Part = {
	expenseId: string;
	amount: number;
	/** Who of theirs shares it: them and their companions, in participant order. */
	participantIds: string[];
};

export type Balance = {
	personId: string;
	/** Everything this person put down. */
	paid: number;
	/** What they end up owing: the fair part moved by limits and extras. */
	share: number;
	/** Their part of the expenses they joined, plus their companions'. */
	fairShare: number;
	/** `fairShare` expense by expense, in expense order. */
	parts: Part[];
	/** How much of `fairShare` is for their companions. */
	coveredShare: number;
	/** Them and their companions who joined at least one expense. */
	heads: number;
	reasons: Reason[];
	/** `paid - share`: positive gets money back, negative owes it. */
	balance: number;
};

/**
 * Everyone's balance, and what the limits could not cover. While `missing` is
 * above zero the parts don't add up to the bill, so nobody pays anybody yet.
 */
export type Split = { balances: Balance[]; missing: number };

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

/**
 * One expense's split: each participant's part, in participant order. Pass
 * `everyone` (the bill's participants) when splitting many expenses of the same bill.
 */
const splitExpense = (
	bill: Bill,
	{
		participantIds,
		total,
		everyone = billParticipants(bill),
	}: { participantIds: string[]; total: number; everyone?: Participant[] },
): { participant: Participant; amount: number }[] => {
	const ids = new Set(participantIds);
	const participants = everyone.filter((participant) =>
		ids.has(participant.id),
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
 * Pours `amount` over the heads of `hosts`, one equal part per head with the
 * leftover units in participant order (a host's heads sit together, in
 * people order, as in `billParticipants`). `room` caps what a host can still
 * take; whatever a full host could not take goes round again over the rest.
 * Returns what nobody had room for.
 */
const pourPerHead = ({
	hosts,
	amount,
	room,
	take,
}: {
	hosts: Entry[];
	amount: number;
	room: (host: Entry) => number;
	take: (host: Entry, part: number) => void;
}): number => {
	let slots = hosts.flatMap((host) =>
		Array.from({ length: host.heads }, () => host),
	);
	let left = amount;
	while (left > 0 && slots.length > 0) {
		const parts = splitAmount(left, slots.length);
		slots.forEach((host, index) => {
			const part = Math.min(parts[index] ?? 0, room(host));
			if (part > 0) {
				take(host, part);
			}
			left -= part;
		});
		// Checked after the round: a host's later head can fill it up.
		slots = slots.filter((host) => room(host) > 0);
	}
	return left;
};

/** Adds one participant's part to their host's line for that expense. */
const addPart = (
	parts: Part[],
	{
		expenseId,
		amount,
		participantId,
	}: { expenseId: string; amount: number; participantId: string },
) => {
	const last = parts.at(-1);
	if (last?.expenseId === expenseId) {
		last.amount += amount;
		last.participantIds.push(participantId);
		return;
	}
	parts.push({ expenseId, amount, participantIds: [participantId] });
};

type Entry = Omit<Balance, "balance" | "reasons"> & {
	adjust: Adjust | undefined;
	capped: number;
	covered: number;
	extra: { amount: number; isPartial: boolean } | null;
	discount: number;
	discountFrom: string[];
};

/**
 * Who owes what, in three steps that every phone runs the same way:
 * 1. Each expense is split among its own participants; a companion's part
 *    lands on their host (companions never pay and never get paid).
 * 2. Extras, in people order: added to the giver's part and taken off the
 *    others', per head, never below zero, at most what the others owe.
 * 3. Limits, last so nobody ends below theirs: a part still above its limit
 *    is trimmed, and the difference is spread per head over the people
 *    without a limit, givers included. With none of those, it goes to the
 *    people with a limit, up to their limit; what still doesn't fit is
 *    `missing`.
 */
export const getSplit = (bill: Bill): Split => {
	const entries = new Map<string, Entry>(
		bill.people.map((person) => [
			person.id,
			{
				personId: person.id,
				paid: 0,
				share: 0,
				fairShare: 0,
				parts: [],
				coveredShare: 0,
				heads: 0,
				adjust: person.adjust,
				capped: 0,
				covered: 0,
				extra: null,
				discount: 0,
				discountFrom: [],
			},
		]),
	);
	const everyone = billParticipants(bill);
	const joined = new Set<string>();

	for (const expense of bill.expenses) {
		for (const payment of expense.payments) {
			const payer = entries.get(payment.personId);
			if (payer) {
				payer.paid += payment.amount;
			}
		}

		const parts = splitExpense(bill, {
			participantIds: expense.participantIds,
			total: expenseTotal(expense),
			everyone,
		});
		for (const { participant, amount } of parts) {
			const host = entries.get(participant.hostId);
			if (!host) {
				continue;
			}
			if (!joined.has(participant.id)) {
				joined.add(participant.id);
				host.heads += 1;
			}
			host.share += amount;
			addPart(host.parts, {
				expenseId: expense.id,
				amount,
				participantId: participant.id,
			});
			if (participant.isCompanion) {
				host.coveredShare += amount;
			}
		}
	}

	const all = [...entries.values()];
	for (const entry of all) {
		entry.fairShare = entry.share;
	}
	const isCapped = (entry: Entry) => entry.adjust?.mode === "cap";
	const limitOf = (entry: Entry) => entry.adjust?.amount ?? 0;

	const withHeads = all.filter((entry) => entry.heads > 0);

	// 2. Extras.
	for (const giver of all) {
		if (giver.adjust?.mode !== "extra") {
			continue;
		}
		// Nobody goes below zero, so what the others owe caps the extra.
		const unplaced = pourPerHead({
			hosts: withHeads.filter((entry) => entry !== giver),
			amount: giver.adjust.amount,
			room: (host) => host.share,
			take: (host, part) => {
				host.share -= part;
				host.discount += part;
				if (host.discountFrom.at(-1) !== giver.personId) {
					host.discountFrom.push(giver.personId);
				}
			},
		});
		const amount = giver.adjust.amount - unplaced;
		giver.share += amount;
		giver.extra = { amount, isPartial: amount < giver.adjust.amount };
	}

	// 3. Limits.
	let uncovered = 0;
	const trimmedIds: string[] = [];
	for (const entry of all) {
		if (isCapped(entry) && entry.share > limitOf(entry)) {
			entry.capped = entry.share - limitOf(entry);
			uncovered += entry.capped;
			entry.share = limitOf(entry);
			trimmedIds.push(entry.personId);
		}
	}
	const open = withHeads.filter((entry) => !isCapped(entry));
	// With nobody open, everyone in an expense has a limit and fills up to it.
	const missing = pourPerHead({
		hosts: open.length > 0 ? open : withHeads,
		amount: uncovered,
		room: (host) =>
			isCapped(host) ? limitOf(host) - host.share : Number.POSITIVE_INFINITY,
		take: (host, part) => {
			host.share += part;
			host.covered += part;
		},
	});

	const balances = all.map(
		({
			adjust,
			capped,
			covered,
			extra,
			discount,
			discountFrom,
			...entry
		}): Balance => {
			// In the order they were applied: extras, then limits.
			const reasons: Reason[] = [];
			// Even at zero: their chip shows the extra, so their card says why it didn't count.
			if (extra) {
				reasons.push({ kind: "extraOwn", ...extra });
			}
			if (discount > 0) {
				reasons.push({
					kind: "extraOthers",
					amount: -discount,
					personIds: discountFrom,
				});
			}
			if (capped > 0) {
				reasons.push({
					kind: "capOwn",
					amount: -capped,
					limit: adjust?.amount ?? 0,
				});
			}
			if (covered > 0) {
				reasons.push({
					kind: "capOthers",
					amount: covered,
					personIds: [...trimmedIds],
				});
			}
			return { ...entry, reasons, balance: entry.paid - entry.share };
		},
	);

	return { balances, missing };
};

export const getBalances = (bill: Bill): Balance[] => getSplit(bill).balances;

/**
 * The most a person can put in on top: everything the others would owe,
 * short of shrinking anyone else's extra. Works it out by offering the whole
 * bill as their extra and keeping what fits.
 */
export const extraMax = (bill: Bill, personId: string): number => {
	const withAmount = (amount: number) =>
		placedExtras(withExtra({ bill, personId, amount }));
	const fits = withAmount(billTotal(bill)).get(personId) ?? 0;
	const others = withAmount(0);
	const keepsOtherExtras = (amount: number) => {
		const placed = withAmount(amount);
		return [...others].every(
			([giverId, amountBefore]) => (placed.get(giverId) ?? 0) >= amountBefore,
		);
	};
	if (keepsOtherExtras(fits)) {
		return fits;
	}

	// Others' extras only shrink as this one grows: find where they start to.
	let kept = 0;
	let shrunk = fits;
	while (shrunk - kept > 1) {
		const middle = Math.floor((kept + shrunk) / 2);
		if (keepsOtherExtras(middle)) {
			kept = middle;
		} else {
			shrunk = middle;
		}
	}
	return kept;
};

/** The bill with `personId` putting `amount` on top, or their fair part at zero. */
const withExtra = ({
	bill,
	personId,
	amount,
}: {
	bill: Bill;
	personId: string;
	amount: number;
}): Bill => ({
	...bill,
	people: bill.people.map((person) => {
		if (person.id !== personId) {
			return person;
		}
		const { adjust: _previous, ...rest } = person;
		return amount > 0 ? { ...rest, adjust: { mode: "extra", amount } } : rest;
	}),
});

/** What each giver's extra actually moves, by person id. */
const placedExtras = (bill: Bill): Map<string, number> => {
	const placed = new Map<string, number>();
	for (const balance of getSplit(bill).balances) {
		for (const reason of balance.reasons) {
			if (reason.kind === "extraOwn") {
				placed.set(balance.personId, reason.amount);
			}
		}
	}
	return placed;
};

/**
 * The shared counter, shown once everyone who is in an expense has a limit:
 * what they can put in between them against what was spent.
 */
export type Budget = {
	isEveryoneCapped: boolean;
	/**
	 * The limits of everyone in an expense, plus what extras put in: someone
	 * in no expense can cover what the limits leave short.
	 */
	limits: number;
	total: number;
	missing: number;
};

export const getBudget = (
	bill: Bill,
	{ balances, missing }: Split = getSplit(bill),
): Budget => {
	const heads = new Map(
		balances.map((balance) => [balance.personId, balance.heads]),
	);
	const inExpenses = bill.people.filter(
		(person) => (heads.get(person.id) ?? 0) > 0,
	);
	const extras = balances
		.flatMap((balance) => balance.reasons)
		.reduce(
			(sum, reason) => sum + (reason.kind === "extraOwn" ? reason.amount : 0),
			0,
		);
	const limits = inExpenses.reduce(
		(sum, person) =>
			sum + (person.adjust?.mode === "cap" ? person.adjust.amount : 0),
		0,
	);
	return {
		isEveryoneCapped:
			inExpenses.length > 0 &&
			inExpenses.every((person) => person.adjust?.mode === "cap"),
		limits: limits + extras,
		total: billTotal(bill),
		missing,
	};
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

/**
 * None while the limits don't cover the bill: see `getSplit`. A screen that
 * already has the split passes it along.
 */
export const getTransfers = (
	bill: Bill,
	{ balances, missing }: Split = getSplit(bill),
): Transfer[] => (missing > 0 ? [] : settleDebts(balances));

/** Transfers nobody has marked as paid yet; none left settles the bill. */
export const getPendingTransfers = (
	bill: Bill,
	transfers: Transfer[] = getTransfers(bill),
): Transfer[] =>
	transfers.filter((transfer) => !bill.paidTransfers.includes(transfer.key));

/** One payer's transfers, in the order the settling made them. */
export type PayerGroup = { fromId: string; transfers: Transfer[] };

/** The transfers by who pays them: one card per payer. */
export const groupByPayer = (transfers: Transfer[]): PayerGroup[] => {
	const groups = new Map<string, PayerGroup>();
	for (const transfer of transfers) {
		const group = groups.get(transfer.fromId) ?? {
			fromId: transfer.fromId,
			transfers: [],
		};
		group.transfers.push(transfer);
		groups.set(transfer.fromId, group);
	}
	return [...groups.values()];
};

/** Someone's line of the split, found by id rather than by seat. */
export const balanceOf = (
	{ balances }: Split,
	personId: string,
): Balance | undefined => balances.find((entry) => entry.personId === personId);
