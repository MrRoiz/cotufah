import { describe, expect, it } from "vitest";

import { MAX_AMOUNT, MAX_EXPENSES, MAX_PEOPLE } from "@/bills/contract";
import { billParticipants } from "@/bills/people";
import {
	type Balance,
	balanceOf,
	billTotal,
	expenseTotal,
	extraMax,
	getBalances,
	getBudget,
	getCovers,
	getSplit,
	getTransfers,
	groupByPayer,
	splitAmount,
	type Transfer,
} from "@/bills/settlement";
import {
	describeSplit,
	describeTransfers,
	type TestAdjust,
	type TestExpense,
	testBill,
} from "@/bills/test-bill";

const crew = ["Ana", "Beto", "Caro", "Dani"];

/** Balances keyed by name, for readable expectations. */
const balancesByName = (bill: ReturnType<typeof testBill>) =>
	Object.fromEntries(
		getBalances(bill).map((entry, index) => [
			bill.people[index]?.name,
			entry.balance,
		]),
	);

describe("splitAmount", () => {
	it("splits evenly when it can", () => {
		expect(splitAmount(90_000, 4)).toEqual([22_500, 22_500, 22_500, 22_500]);
	});

	it("gives the leftover units to the first participants, one each", () => {
		expect(splitAmount(100_000, 3)).toEqual([33_334, 33_333, 33_333]);
		expect(splitAmount(11, 4)).toEqual([3, 3, 3, 2]);
	});

	it("still adds up when there are fewer units than people", () => {
		const parts = splitAmount(19, 20);
		expect(parts.filter((part) => part === 1)).toHaveLength(19);
		expect(parts.at(-1)).toBe(0);
		expect(parts.reduce((sum, part) => sum + part, 0)).toBe(19);
	});

	it("splits dollars to the cent", () => {
		expect(splitAmount(1_000, 3)).toEqual([334, 333, 333]);
	});
});

describe("getTransfers: nights out", () => {
	it("one paid the restaurant, two shared the bar", () => {
		const bill = testBill({
			people: crew,
			expenses: [
				{ name: "Restaurante", paid: { Ana: 200_000 } },
				{ name: "Bar", paid: { Beto: 60_000, Caro: 30_000 } },
			],
		});

		expect(balancesByName(bill)).toEqual({
			Ana: 127_500,
			Beto: -12_500,
			Caro: -42_500,
			Dani: -72_500,
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Dani → Ana 72500",
			"Caro → Ana 42500",
			"Beto → Ana 12500",
		]);
	});

	it("someone left out of the bar pays nothing for it; the rest absorb it", () => {
		const bill = testBill({
			people: crew,
			expenses: [
				{ name: "Restaurante", paid: { Ana: 150_000, Beto: 50_000 } },
				{
					name: "Bar",
					paid: { Beto: 60_000, Caro: 30_000 },
					among: ["Ana", "Beto", "Caro"],
				},
			],
		});

		expect(balancesByName(bill)).toEqual({
			Ana: 70_000,
			Beto: 30_000,
			Caro: -50_000,
			Dani: -50_000,
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 50000",
			"Dani → Ana 20000",
			"Dani → Beto 30000",
		]);
	});

	it("whoever pays without eating gets all of it back", () => {
		const bill = testBill({
			people: crew,
			expenses: [
				{
					name: "Domicilio",
					paid: { Ana: 90_000 },
					among: ["Beto", "Caro", "Dani"],
				},
			],
		});

		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Ana 30000",
			"Caro → Ana 30000",
			"Dani → Ana 30000",
		]);
	});

	it("a gift: one person pays for exactly one other", () => {
		const bill = testBill({
			people: crew,
			expenses: [{ name: "Regalo", paid: { Beto: 45_000 }, among: ["Dani"] }],
		});

		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Dani → Beto 45000",
		]);
	});

	it("two co-payers who both overpaid are paid back in one pass", () => {
		const bill = testBill({
			people: crew,
			expenses: [{ name: "Cena", paid: { Ana: 70_000, Beto: 30_000 } }],
		});

		expect(balancesByName(bill)).toEqual({
			Ana: 45_000,
			Beto: 5_000,
			Caro: -25_000,
			Dani: -25_000,
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 25000",
			"Dani → Ana 20000",
			"Dani → Beto 5000",
		]);
	});
});

describe("getTransfers: tricky bills", () => {
	it("debts that go round in a circle cancel out", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [
				{ name: "Taxi", paid: { Ana: 30_000 }, among: ["Beto"] },
				{ name: "Pola", paid: { Beto: 30_000 }, among: ["Caro"] },
				{ name: "Empanadas", paid: { Caro: 30_000 }, among: ["Ana"] },
			],
		});

		expect(getTransfers(bill)).toEqual([]);
	});

	it("the person in the middle of a chain drops out", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [
				{ name: "Arepa", paid: { Beto: 10_000 }, among: ["Ana"] },
				{ name: "Gaseosa", paid: { Caro: 10_000 }, among: ["Beto"] },
			],
		});

		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Ana → Caro 10000",
		]);
	});

	it("everyone paying exactly their share needs no transfers", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [
				{ name: "Vaca", paid: { Ana: 20_000, Beto: 20_000, Caro: 20_000 } },
			],
		});

		expect(getTransfers(bill)).toEqual([]);
	});

	it("a bill with people but no expenses settles to nothing", () => {
		expect(getTransfers(testBill({ people: crew }))).toEqual([]);
	});

	it("the leftover follows the bill's people order, not the tap order", () => {
		const tappedBackwards = testBill({
			people: crew,
			expenses: [
				{ name: "Chicles", paid: { Ana: 10 }, among: ["Dani", "Caro", "Beto"] },
			],
		});

		// 10 / 3 = 4, 3, 3: Beto comes first in the bill, so Beto owes the extra peso.
		expect(balancesByName(tappedBackwards)).toEqual({
			Ana: 10,
			Beto: -4,
			Caro: -3,
			Dani: -3,
		});
	});

	it("odd pesos across many expenses still balance to zero", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [
				{ name: "Uno", paid: { Ana: 100_001 } },
				{ name: "Dos", paid: { Beto: 7 } },
				{ name: "Tres", paid: { Caro: 33_333 }, among: ["Ana", "Beto"] },
			],
		});

		const sum = getBalances(bill).reduce(
			(total, entry) => total + entry.balance,
			0,
		);
		expect(sum).toBe(0);
	});

	it("cents split in dollars", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			currency: "USD",
			expenses: [{ name: "Coffee", paid: { Ana: 1_000 } }],
		});

		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Ana 333",
			"Caro → Ana 333",
		]);
	});

	it("the biggest bill the app allows stays exact", () => {
		const people = Array.from(
			{ length: MAX_PEOPLE },
			(_, index) => `P${index + 1}`,
		);
		const expenses: TestExpense[] = Array.from(
			{ length: MAX_EXPENSES },
			(_, index) => ({
				name: `Gasto ${index + 1}`,
				paid: { [people[index % people.length] ?? "P1"]: MAX_AMOUNT },
			}),
		);
		const bill = testBill({ people, expenses });

		expect(billTotal(bill)).toBe(MAX_AMOUNT * MAX_EXPENSES);
		expect(Number.isSafeInteger(billTotal(bill))).toBe(true);
		const sum = getBalances(bill).reduce(
			(total, entry) => total + entry.balance,
			0,
		);
		expect(sum).toBe(0);
	});

	it("gives the same transfers every time for the same bill", () => {
		const build = () =>
			testBill({
				people: crew,
				expenses: [{ name: "Empate", paid: { Ana: 40_000, Beto: 40_000 } }],
			});

		expect(getTransfers(build())).toEqual(getTransfers(build()));
	});

	it("people owed the same amount are paid in the bill's people order", () => {
		const bill = testBill({
			people: crew,
			expenses: [{ name: "Empate", paid: { Ana: 50_000, Beto: 50_000 } }],
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 25000",
			"Dani → Beto 25000",
		]);
	});
});

/** Small seeded generator: a failing random bill can be replayed. */
const seededRandom = (seed: number) => {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
	};
};

/** A whole number from `low` to `high`, both included. */
const betweenOf =
	(random: () => number) =>
	(low: number, high: number): number =>
		low + Math.floor(random() * (high - low + 1));

const pickSome = <Item>(items: Item[], random: () => number): Item[] => {
	const picked = items.filter(() => random() < 0.5);
	const fallback = items[Math.floor(random() * items.length)];
	return picked.length > 0 || fallback === undefined ? picked : [fallback];
};

const randomBill = (seed: number) => {
	const random = seededRandom(seed);
	const between = betweenOf(random);
	const people = Array.from(
		{ length: between(2, MAX_PEOPLE) },
		(_, index) => `P${index + 1}`,
	);
	const expenses: TestExpense[] = Array.from(
		{ length: between(1, 15) },
		(_, index) => ({
			name: `Gasto ${index + 1}`,
			paid: Object.fromEntries(
				pickSome(people, random)
					.slice(0, 3)
					.map((name) => [name, between(1, 1_000_000)]),
			),
			among: pickSome(people, random),
		}),
	);
	return testBill({ people, expenses });
};

/**
 * Doing every transfer leaves everyone even, with whole positive amounts,
 * fewer transfers than the people who are not even, and only debtors paying
 * creditors.
 */
const expectSettles = (balances: Balance[], transfers: Transfer[]) => {
	// Doing every transfer leaves nobody owing anything.
	const left = new Map(
		balances.map((entry) => [entry.personId, entry.balance]),
	);
	for (const transfer of transfers) {
		expect(Number.isInteger(transfer.amount)).toBe(true);
		expect(transfer.amount).toBeGreaterThan(0);
		expect(transfer.fromId).not.toBe(transfer.toId);
		left.set(
			transfer.fromId,
			(left.get(transfer.fromId) ?? 0) + transfer.amount,
		);
		left.set(transfer.toId, (left.get(transfer.toId) ?? 0) - transfer.amount);
	}
	expect([...left.values()].every((balance) => balance === 0)).toBe(true);

	// Greedy settling needs fewer transfers than the people who are not even.
	const unsettled = balances.filter((entry) => entry.balance !== 0).length;
	expect(transfers.length).toBeLessThanOrEqual(Math.max(0, unsettled - 1));

	// Only debtors pay and only creditors get paid.
	const balanceOf = new Map(
		balances.map((entry) => [entry.personId, entry.balance]),
	);
	for (const transfer of transfers) {
		expect(balanceOf.get(transfer.fromId)).toBeLessThan(0);
		expect(balanceOf.get(transfer.toId)).toBeGreaterThan(0);
	}
};

describe("groupByPayer and balanceOf: one card per payer", () => {
	const bill = testBill({
		people: crew,
		expenses: [{ name: "Cena", paid: { Dani: 120_000 } }],
	});
	const ids = Object.fromEntries(
		bill.people.map((person) => [person.name, person.id]),
	);

	it("keeps each payer's transfers together, in settling order", () => {
		const transfers: Transfer[] = [
			{ key: "a", fromId: "p1", toId: "p3", amount: 10 },
			{ key: "b", fromId: "p2", toId: "p3", amount: 20 },
			{ key: "c", fromId: "p1", toId: "p4", amount: 30 },
		];
		expect(groupByPayer(transfers)).toEqual([
			{ fromId: "p1", transfers: [transfers[0], transfers[2]] },
			{ fromId: "p2", transfers: [transfers[1]] },
		]);
	});

	it("finds someone's line by id", () => {
		const split = getSplit(bill);
		expect(balanceOf(split, ids.Dani ?? "")?.balance).toBe(90_000);
		expect(balanceOf(split, "nobody")).toBeUndefined();
	});
});

describe("getTransfers: 500 random bills", () => {
	const seeds = Array.from({ length: 500 }, (_, index) => index + 1);

	it.each(seeds)("seed %i settles everyone exactly", (seed) => {
		const bill = randomBill(seed);
		const balances = getBalances(bill);
		const transfers = getTransfers(bill);

		// Every peso paid is someone's share.
		const totalShare = balances.reduce((sum, entry) => sum + entry.share, 0);
		expect(totalShare).toBe(billTotal(bill));

		// Leftover units never pile up: each fair part is within one of the exact one.
		const exactShares = new Map<string, number>();
		for (const expense of bill.expenses) {
			const each = expenseTotal(expense) / expense.participantIds.length;
			for (const personId of expense.participantIds) {
				exactShares.set(personId, (exactShares.get(personId) ?? 0) + each);
			}
		}
		for (const entry of balances) {
			const exactShare = exactShares.get(entry.personId) ?? 0;
			expect(Math.abs(entry.fairShare - exactShare)).toBeLessThan(1);
		}

		expectSettles(balances, transfers);
	});
});

/** Oscar pays for Laura, who is not in the crew: the night from the design. */
const withLaura = (expenses: TestExpense[]) =>
	testBill({
		people: ["Ana", "Beto", "Caro", "Oscar"],
		companions: { Oscar: ["Laura"] },
		expenses,
	});

describe("companions: someone pays for someone else", () => {
	it("Laura's share lands on Oscar, and only people settle", () => {
		const bill = withLaura([
			{ name: "Restaurante", paid: { Ana: 150_000, Oscar: 100_000 } },
			{
				name: "Bar",
				paid: { Beto: 90_000 },
				among: ["Beto", "Caro", "Oscar"],
			},
		]);

		expect(balancesByName(bill)).toEqual({
			Ana: 100_000,
			Beto: 10_000,
			Caro: -80_000,
			Oscar: -30_000,
		});
		const oscar = getBalances(bill).find((entry) => entry.personId === "p4");
		expect(oscar).toMatchObject({ share: 130_000, coveredShare: 50_000 });
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 80000",
			"Oscar → Ana 20000",
			"Oscar → Beto 10000",
		]);
	});

	it("a companion is never a balance nor a side of a transfer", () => {
		const bill = withLaura([
			{ name: "Taxi", paid: { Ana: 50_000 }, among: ["Ana", "Laura"] },
		]);

		expect(getBalances(bill).map((entry) => entry.personId)).toEqual([
			"p1",
			"p2",
			"p3",
			"p4",
		]);
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 25000",
		]);
	});

	it("the host pays for a companion even when the host is not in", () => {
		const bill = withLaura([
			{
				name: "Postre",
				paid: { Ana: 30_000 },
				among: ["Ana", "Beto", "Laura"],
			},
		]);

		const oscar = getBalances(bill).find((entry) => entry.personId === "p4");
		expect(oscar).toMatchObject({
			paid: 0,
			share: 10_000,
			coveredShare: 10_000,
			balance: -10_000,
		});
	});

	it("an expense only the companion shares is all on the host", () => {
		const bill = withLaura([
			{ name: "Regalo", paid: { Beto: 80_000 }, among: ["Laura"] },
		]);

		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Beto 80000",
		]);
	});

	it("a host who paid for both of them is even", () => {
		const bill = withLaura([
			{ name: "Cine", paid: { Oscar: 40_000 }, among: ["Oscar", "Laura"] },
		]);

		expect(balancesByName(bill).Oscar).toBe(0);
		expect(getTransfers(bill)).toEqual([]);
	});

	it("leftover units go to the host before the companion, in people order", () => {
		// Oscar, Laura, Ana: 101 splits 34 · 34 · 33.
		const bill = testBill({
			people: ["Oscar", "Ana"],
			companions: { Oscar: ["Laura"] },
			expenses: [{ name: "Chicles", paid: { Ana: 101 } }],
		});

		const [oscar, ana] = getBalances(bill);
		expect(oscar).toMatchObject({ share: 68, coveredShare: 34 });
		expect(ana).toMatchObject({ share: 33, balance: 68 });
	});

	it("a companion sits right after their host, not at the end", () => {
		// Ana, Laura (Ana's), Beto: 101 splits 34 · 34 · 33, so Beto gets 33.
		const bill = testBill({
			people: ["Ana", "Beto"],
			companions: { Ana: ["Laura"] },
			expenses: [{ name: "Chicles", paid: { Beto: 101 } }],
		});

		expect(balancesByName(bill)).toEqual({ Ana: -68, Beto: 68 });
	});

	it("two hosts, each with their own companions", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			companions: { Ana: ["Hijo"], Caro: ["Pareja", "Mamá"] },
			expenses: [{ name: "Finca", paid: { Beto: 600_000 } }],
		});

		// Six people at 100000 each; Beto only owes his own.
		expect(balancesByName(bill)).toEqual({
			Ana: -200_000,
			Beto: 500_000,
			Caro: -300_000,
		});
	});

	it("keeps each expense's part, the host's and their companions' together", () => {
		const bill = testBill({
			people: ["Ana", "Oscar"],
			companions: { Oscar: ["Laura"] },
			expenses: [
				{ name: "Cena", paid: { Ana: 90_000 } },
				{ name: "Taxi", paid: { Oscar: 20_000 }, among: ["Laura", "Ana"] },
			],
		});
		const [ana, oscar] = getBalances(bill);

		expect(ana?.parts).toEqual([
			{ expenseId: "e1", amount: 30_000, participantIds: ["p1"] },
			{ expenseId: "e2", amount: 10_000, participantIds: ["p1"] },
		]);
		// Oscar sits out the taxi, so only Laura's part lands on him.
		expect(oscar?.parts).toEqual([
			{ expenseId: "e1", amount: 60_000, participantIds: ["p2", "c1"] },
			{ expenseId: "e2", amount: 10_000, participantIds: ["c1"] },
		]);
	});

	it("a host and companion round as one group, so even groups stay even", () => {
		// Each head owes 15.000,5, so each pair owes exactly 30.001.
		const bill = testBill({
			people: ["Oscar", "Cris"],
			companions: { Oscar: ["Laura"], Cris: ["Dani"] },
			expenses: [
				{ name: "Arepas", paid: { Oscar: 40_001 } },
				{ name: "Jugos", paid: { Cris: 20_001 } },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: { Oscar: "30001 = 30001", Cris: "30001 = 30001" },
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Cris → Oscar 10000",
		]);
	});
});

describe("getCovers: what a host puts in for companions", () => {
	const restaurante = (among: string[]) =>
		withLaura([{ name: "Restaurante", paid: { Ana: 250_000 }, among }]);
	const coversOf = (bill: ReturnType<typeof withLaura>) => {
		const expense = bill.expenses[0];
		if (!expense) {
			throw new Error("no expense");
		}
		return getCovers(bill, {
			participantIds: expense.participantIds,
			total: 250_000,
		});
	};

	it("host and companion in: the host's whole part", () => {
		const bill = restaurante(["Ana", "Beto", "Caro", "Oscar", "Laura"]);
		expect(coversOf(bill)).toEqual([
			{
				hostId: "p4",
				companionNames: ["Laura"],
				isHostIn: true,
				amount: 100_000,
			},
		]);
	});

	it("host out, companion in: only the companion's part", () => {
		const bill = restaurante(["Ana", "Beto", "Caro", "Laura"]);
		expect(coversOf(bill)).toEqual([
			{
				hostId: "p4",
				companionNames: ["Laura"],
				isHostIn: false,
				amount: 62_500,
			},
		]);
	});

	it("companion out: nothing to cover, even with the host in", () => {
		const bill = restaurante(["Ana", "Oscar"]);
		expect(coversOf(bill)).toEqual([]);
	});

	it("lists only the companions who are in, hosts in people order", () => {
		const bill = testBill({
			people: ["Ana", "Beto"],
			companions: { Beto: ["Pareja"], Ana: ["Hijo", "Hija"] },
			expenses: [
				{
					name: "Pizza",
					paid: { Ana: 50_000 },
					among: ["Beto", "Pareja", "Hija"],
				},
			],
		});
		const expense = bill.expenses[0];
		if (!expense) {
			throw new Error("no expense");
		}

		const covers = getCovers(bill, {
			participantIds: expense.participantIds,
			total: 50_000,
		});
		expect(covers.map((cover) => [cover.hostId, cover.companionNames])).toEqual(
			[
				["p1", ["Hija"]],
				["p2", ["Pareja"]],
			],
		);
		// Ana's Hija comes before Beto: Hija, Beto, Pareja at 16667 · 16667 · 16666.
		expect(covers.map((cover) => cover.amount)).toEqual([16_667, 33_333]);
	});
});

/**
 * A random bill where some people bring companions, and the same night with
 * every companion written as a person right after their host.
 */
const randomCompanionNight = (seed: number) => {
	const random = seededRandom(seed);
	const between = betweenOf(random);
	// Five people with up to three companions each stays within MAX_PEOPLE.
	const people = Array.from(
		{ length: between(2, 5) },
		(_, index) => `P${index + 1}`,
	);
	const companions: Record<string, string[]> = {};
	for (const host of people) {
		const count = random() < 0.4 ? between(1, 3) : 0;
		if (count > 0) {
			companions[host] = Array.from(
				{ length: count },
				(_, index) => `${host}-C${index + 1}`,
			);
		}
	}
	const everyone = people.flatMap((name) => [
		name,
		...(companions[name] ?? []),
	]);
	const expenses: TestExpense[] = Array.from(
		{ length: between(1, 10) },
		(_, index) => ({
			name: `Gasto ${index + 1}`,
			paid: Object.fromEntries(
				pickSome(people, random)
					.slice(0, 3)
					.map((name) => [name, between(1, 1_000_000)]),
			),
			among: pickSome(everyone, random),
		}),
	);

	return {
		companions,
		withCompanions: testBill({ people, companions, expenses }),
		asPeople: testBill({ people: everyone, expenses }),
	};
};

describe("companions: 300 random nights", () => {
	const seeds = Array.from({ length: 300 }, (_, index) => index + 1);

	it.each(
		seeds,
	)("seed %i charges each host their group's share, within a peso", (seed) => {
		const { companions, withCompanions, asPeople } = randomCompanionNight(seed);
		const separate = new Map(
			getBalances(asPeople).map((entry, index) => [
				asPeople.people[index]?.name,
				entry,
			]),
		);
		const hostOf = new Map(
			billParticipants(withCompanions).map((participant) => [
				participant.id,
				participant.hostId,
			]),
		);
		const exactShares = new Map<string, number>();
		for (const expense of withCompanions.expenses) {
			const each = expenseTotal(expense) / expense.participantIds.length;
			for (const participantId of expense.participantIds) {
				const hostId = hostOf.get(participantId) ?? "";
				exactShares.set(hostId, (exactShares.get(hostId) ?? 0) + each);
			}
		}

		for (const [index, entry] of getBalances(withCompanions).entries()) {
			const host = withCompanions.people[index]?.name ?? "";
			const groupPaid = [host, ...(companions[host] ?? [])]
				.map((name) => separate.get(name)?.paid ?? 0)
				.reduce((total, paid) => total + paid, 0);
			const exactShare = exactShares.get(entry.personId) ?? 0;

			expect(entry.paid).toBe(groupPaid);
			// The group rounds as one: a host with companions is never off by more.
			expect(Math.abs(entry.share - exactShare)).toBeLessThan(1);
			expect(entry.balance).toBe(entry.paid - entry.share);
		}

		const sum = getBalances(withCompanions).reduce(
			(total, entry) => total + entry.balance,
			0,
		);
		expect(sum).toBe(0);
		const personIds = new Set(withCompanions.people.map((person) => person.id));
		for (const transfer of getTransfers(withCompanions)) {
			expect(personIds.has(transfer.fromId)).toBe(true);
			expect(personIds.has(transfer.toId)).toBe(true);
		}
	});
});

/**
 * Limits and extras. Every expected number below comes from a separate
 * reference implementation of the same rules (written apart from this code
 * and checked against it on thousands of random bills), not from this module.
 */
describe("limits and extras: nights from the design and mixed bills", () => {
	it("slide 3: Caro caps at 60.000, the other three cover the rest", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: { Caro: { cap: 60_000 } },
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "100000 = 90000 +10000 capOthers (Caro)",
				Beto: "100000 = 90000 +10000 capOthers (Caro)",
				Caro: "60000 = 90000 -30000 capOwn",
				Oscar: "100000 = 90000 +10000 capOthers (Caro)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 100000",
			"Caro → Ana 40000",
			"Caro → Beto 20000",
		]);
	});

	it("slide 4: Oscar puts 30.000 more and Caro stays at her limit", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: { Caro: { cap: 60_000 }, Oscar: { extra: 30_000 } },
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "86667 = 90000 -10000 extraOthers (Oscar) +6667 capOthers (Caro)",
				Beto: "86667 = 90000 -10000 extraOthers (Oscar) +6667 capOthers (Caro)",
				Caro: "60000 = 90000 -10000 extraOthers (Oscar) -20000 capOwn",
				Oscar: "126666 = 90000 +30000 extraOwn +6666 capOthers (Caro)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 126666",
			"Caro → Ana 26667",
			"Caro → Beto 33333",
		]);
	});

	it("slide 6: Oscar's limit covers him and Laura", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			companions: { Oscar: ["Laura"] },
			adjust: { Oscar: { cap: 100_000 } },
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 150_000, Oscar: 100_000 },
					among: ["Ana", "Beto", "Caro", "Oscar", "Laura"],
				},
				{
					name: "Bar",
					paid: { Beto: 90_000 },
					among: ["Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "60000 = 50000 +10000 capOthers (Oscar)",
				Beto: "90000 = 80000 +10000 capOthers (Oscar)",
				Caro: "90000 = 80000 +10000 capOthers (Oscar)",
				Oscar: "100000 = 130000 -30000 capOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 90000",
		]);
	});

	it("slide 7: Ana puts more, Laura counts as one more head on Oscar", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			companions: { Oscar: ["Laura"] },
			adjust: { Ana: { extra: 50_000 } },
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 150_000, Oscar: 100_000 },
					among: ["Ana", "Beto", "Caro", "Oscar", "Laura"],
				},
				{
					name: "Bar",
					paid: { Beto: 90_000 },
					among: ["Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "100000 = 50000 +50000 extraOwn",
				Beto: "67500 = 80000 -12500 extraOthers (Ana)",
				Caro: "67500 = 80000 -12500 extraOthers (Ana)",
				Oscar: "105000 = 130000 -25000 extraOthers (Ana)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Ana 50000",
			"Caro → Beto 17500",
			"Oscar → Beto 5000",
		]);
	});

	it("slide 8: Dani skips the bar and Eli everything; Caro has a limit", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani", "Eli"],
			adjust: { Caro: { cap: 50_000 } },
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 200_000 },
					among: ["Ana", "Beto", "Caro", "Dani"],
				},
				{ name: "Bar", paid: { Beto: 90_000 }, among: ["Ana", "Beto", "Caro"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "90000 = 80000 +10000 capOthers (Caro)",
				Beto: "90000 = 80000 +10000 capOthers (Caro)",
				Caro: "50000 = 80000 -30000 capOwn",
				Dani: "60000 = 50000 +10000 capOthers (Caro)",
				Eli: "0 = 0",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Dani → Ana 60000",
			"Caro → Ana 50000",
		]);
	});

	it("slide 11: everyone has a limit and 90.000 are missing", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: {
				Ana: { cap: 80_000 },
				Beto: { cap: 80_000 },
				Caro: { cap: 60_000 },
				Oscar: { cap: 50_000 },
			},
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 90_000,
			people: {
				Ana: "80000 = 90000 -10000 capOwn",
				Beto: "80000 = 90000 -10000 capOwn",
				Caro: "60000 = 90000 -30000 capOwn",
				Oscar: "50000 = 90000 -40000 capOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([]);
	});

	it("slide 11: the limits add up exactly", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: {
				Ana: { cap: 80_000 },
				Beto: { cap: 80_000 },
				Caro: { cap: 60_000 },
				Oscar: { cap: 140_000 },
			},
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "80000 = 90000 -10000 capOwn",
				Beto: "80000 = 90000 -10000 capOwn",
				Caro: "60000 = 90000 -30000 capOwn",
				Oscar: "140000 = 90000 +50000 capOthers (Ana, Beto, Caro)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 140000",
			"Caro → Ana 20000",
			"Caro → Beto 40000",
		]);
	});

	it("slide 11: the limits leave 20.000 to spare", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: {
				Ana: { cap: 80_000 },
				Beto: { cap: 80_000 },
				Caro: { cap: 60_000 },
				Oscar: { cap: 160_000 },
			},
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro", "Oscar"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "80000 = 90000 -10000 capOwn",
				Beto: "80000 = 90000 -10000 capOwn",
				Caro: "60000 = 90000 -30000 capOwn",
				Oscar: "140000 = 90000 +50000 capOthers (Ana, Beto, Caro)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 140000",
			"Caro → Ana 20000",
			"Caro → Beto 40000",
		]);
	});

	it("slide 13: Ana puts 90.000 more over nine heads", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			companions: {
				Caro: ["Sofía", "Tomás", "Lucía", "Pedro"],
				Oscar: ["Laura", "Carlos"],
			},
			adjust: { Ana: { extra: 90_000 } },
			expenses: [
				{
					name: "Cena",
					paid: { Ana: 500_000 },
					among: [
						"Ana",
						"Beto",
						"Caro",
						"Sofía",
						"Tomás",
						"Lucía",
						"Pedro",
						"Oscar",
						"Laura",
						"Carlos",
					],
				},
				{
					name: "Bar",
					paid: { Beto: 150_000 },
					among: ["Ana", "Beto", "Oscar", "Laura", "Carlos"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "170000 = 80000 +90000 extraOwn",
				Beto: "70000 = 80000 -10000 extraOthers (Ana)",
				Caro: "200000 = 250000 -50000 extraOthers (Ana)",
				Oscar: "210000 = 240000 -30000 extraOthers (Ana)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Oscar → Ana 210000",
			"Caro → Ana 120000",
			"Caro → Beto 80000",
		]);
	});

	it("a long night: companions, people left out, three limits and three extras", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani", "Eli", "Fer", "Hugo"],
			companions: { Ana: ["Laura"], Caro: ["Sofía", "Tomás"], Fer: ["Gabi"] },
			adjust: {
				Ana: { extra: 40_000 },
				Caro: { cap: 90_000 },
				Dani: { cap: 70_000 },
				Eli: { extra: 25_000 },
				Fer: { cap: 60_000 },
				Hugo: { extra: 15_000 },
			},
			expenses: [
				{
					name: "Cena",
					paid: { Ana: 300_000, Dani: 187_300 },
					among: [
						"Ana",
						"Laura",
						"Beto",
						"Caro",
						"Sofía",
						"Tomás",
						"Dani",
						"Fer",
					],
				},
				{
					name: "Taxi",
					paid: { Beto: 63_000 },
					among: ["Ana", "Laura", "Beto", "Fer", "Gabi"],
				},
				{
					name: "Bar",
					paid: { Caro: 211_111 },
					among: ["Caro", "Sofía", "Dani", "Fer", "Ana"],
				},
				{
					name: "Helados",
					paid: { Fer: 37_001 },
					among: ["Laura", "Sofía", "Tomás", "Gabi"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "393243 = 198498 +40000 extraOwn -8890 extraOthers (Eli, Hugo) +163635 capOthers (Caro, Dani, Fer)",
				Beto: "145169 = 73512 -10160 extraOthers (Ana, Eli, Hugo) +81817 capOthers (Caro, Dani, Fer)",
				Caro: "90000 = 285683 -30478 extraOthers (Ana, Eli, Hugo) -165205 capOwn",
				Dani: "70000 = 103134 -10158 extraOthers (Ana, Eli, Hugo) -22976 capOwn",
				Eli: "25000 = 0 +25000 extraOwn",
				Fer: "60000 = 137585 -20314 extraOthers (Ana, Eli, Hugo) -57271 capOwn",
				Hugo: "15000 = 0 +15000 extraOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Ana → Caro 93243",
			"Beto → Caro 27868",
			"Beto → Dani 54301",
			"Eli → Dani 25000",
			"Fer → Dani 22999",
			"Hugo → Dani 15000",
		]);
	});

	it("an extra bigger than what the others owe stops at what they owe", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			companions: { Beto: ["Laura"] },
			adjust: { Ana: { extra: 500_000 } },
			expenses: [
				{
					name: "Café",
					paid: { Caro: 30_000 },
					among: ["Beto", "Laura", "Caro"],
				},
				{ name: "Pan", paid: { Ana: 10_000 }, among: ["Ana", "Beto"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "40000 = 5000 +35000 extraOwn",
				Beto: "0 = 25000 -25000 extraOthers (Ana)",
				Caro: "0 = 10000 -10000 extraOthers (Ana)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Ana → Caro 30000",
		]);
	});

	it("an extra with nothing left to take still says so", () => {
		// Ana is in no expense, so Beto's extra can't come off her part.
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust: { Ana: { extra: 60_000 }, Beto: { extra: 20_000 } },
			expenses: [
				{ name: "Pizza", paid: { Caro: 60_000 }, among: ["Beto", "Caro"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "60000 = 0 +60000 extraOwn",
				Beto: "0 = 30000 +0 extraOwn -30000 extraOthers (Ana)",
				Caro: "0 = 30000 -30000 extraOthers (Ana)",
			},
		});
		const betoId = bill.people.find((person) => person.name === "Beto")?.id;
		const beto = getSplit(bill).balances.find(
			(entry) => entry.personId === betoId,
		);
		expect(beto?.reasons[0]).toEqual({
			kind: "extraOwn",
			amount: 0,
			isPartial: true,
		});
	});

	it("two extras in a row: the second sees what the first left", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani"],
			companions: { Dani: ["Eva"] },
			adjust: { Ana: { extra: 60_000 }, Beto: { extra: 60_000 } },
			expenses: [
				{
					name: "Asado",
					paid: { Caro: 200_000 },
					among: ["Ana", "Beto", "Caro", "Dani", "Eva"],
				},
				{ name: "Hielo", paid: { Dani: 9000 }, among: ["Caro", "Dani"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "85000 = 40000 +60000 extraOwn -15000 extraOthers (Beto)",
				Beto: "85000 = 40000 +60000 extraOwn -15000 extraOthers (Ana)",
				Caro: "14500 = 44500 -30000 extraOthers (Ana, Beto)",
				Dani: "24500 = 84500 -60000 extraOthers (Ana, Beto)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Ana → Caro 85000",
			"Beto → Caro 85000",
			"Dani → Caro 15500",
		]);
	});

	it("a host's limit covers their companions, and only free heads pick it up", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani"],
			companions: { Ana: ["Bea", "Cris", "Dora"], Caro: ["Leo"] },
			adjust: { Ana: { cap: 100_000 }, Dani: { cap: 30_000 } },
			expenses: [
				{
					name: "Finca",
					paid: { Beto: 400_000 },
					among: ["Ana", "Bea", "Cris", "Dora", "Beto", "Caro", "Leo", "Dani"],
				},
				{
					name: "Mercado",
					paid: { Caro: 123_457 },
					among: ["Ana", "Bea", "Caro", "Leo", "Dani"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "100000 = 249383 -149383 capOwn",
				Beto: "114692 = 50000 +64692 capOthers (Ana, Dani)",
				Caro: "278765 = 149383 +129382 capOthers (Ana, Dani)",
				Dani: "30000 = 74691 -44691 capOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Beto 155308",
			"Ana → Beto 100000",
			"Dani → Beto 30000",
		]);
	});

	it("a limit on someone who joined nothing changes nothing", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust: { Caro: { cap: 1000 } },
			expenses: [
				{ name: "Cine", paid: { Ana: 50_000 }, among: ["Ana", "Beto"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: { Ana: "25000 = 25000", Beto: "25000 = 25000", Caro: "0 = 0" },
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Ana 25000",
		]);
	});

	it("a limit with exactly one peso of room left still takes it", () => {
		// Caro's limit leaves 20.000, poured over all three: Ana takes 6.667 and
		// has exactly one peso of room left, which the second round must use.
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust: {
				Ana: { cap: 36_668 },
				Beto: { cap: 35_000 },
				Caro: { cap: 10_000 },
			},
			expenses: [{ name: "Cena", paid: { Ana: 90_000 } }],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 8_332,
			people: {
				Ana: "36668 = 30000 +6668 capOthers (Caro)",
				Beto: "35000 = 30000 +5000 capOthers (Caro)",
				Caro: "10000 = 30000 -20000 capOwn",
			},
		});
	});

	it("a part exactly at its limit is not trimmed, so nobody names it", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust: { Ana: { cap: 30_000 }, Beto: { cap: 20_000 } },
			expenses: [{ name: "Cena", paid: { Caro: 90_000 } }],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "30000 = 30000",
				Beto: "20000 = 30000 -10000 capOwn",
				Caro: "40000 = 30000 +10000 capOthers (Beto)",
			},
		});
	});

	it("someone who joined nothing owes only their own extra", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			companions: { Beto: ["Laura"] },
			adjust: { Caro: { extra: 20_000 } },
			expenses: [
				{
					name: "Cine",
					paid: { Ana: 60_000 },
					among: ["Ana", "Beto", "Laura"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "13333 = 20000 -6667 extraOthers (Caro)",
				Beto: "26667 = 40000 -13333 extraOthers (Caro)",
				Caro: "20000 = 0 +20000 extraOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Ana 26667",
			"Caro → Ana 20000",
		]);
	});

	it("everyone capped: limits with room take the uncovered part, up to their limit", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			companions: { Beto: ["Laura"] },
			adjust: {
				Ana: { cap: 50_000 },
				Beto: { cap: 200_000 },
				Caro: { cap: 120_000 },
			},
			expenses: [
				{
					name: "Hotel",
					paid: { Ana: 300_000 },
					among: ["Ana", "Beto", "Laura", "Caro"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "50000 = 75000 -25000 capOwn",
				Beto: "166667 = 150000 +16667 capOthers (Ana)",
				Caro: "83333 = 75000 +8333 capOthers (Ana)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Ana 166667",
			"Caro → Ana 83333",
		]);
	});

	it("everyone capped with a companion: short by a few pesos", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			companions: { Beto: ["Laura"] },
			adjust: {
				Ana: { cap: 99_999 },
				Beto: { cap: 100_000 },
				Caro: { cap: 100_000 },
			},
			expenses: [
				{
					name: "Hotel",
					paid: { Ana: 300_000 },
					among: ["Ana", "Beto", "Laura", "Caro"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 1,
			people: {
				Ana: "99999 = 75000 +24999 capOthers (Beto)",
				Beto: "100000 = 150000 -50000 capOwn",
				Caro: "100000 = 75000 +25000 capOthers (Beto)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([]);
	});

	it("leftover units go in participant order through limits and extras", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani"],
			companions: { Beto: ["Laura"] },
			adjust: { Ana: { cap: 1 }, Caro: { extra: 5 } },
			expenses: [
				{
					name: "Chicle",
					paid: { Dani: 10 },
					among: ["Ana", "Beto", "Laura", "Caro", "Dani"],
				},
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "0 = 2 -2 extraOthers (Caro)",
				Beto: "2 = 4 -2 extraOthers (Caro)",
				Caro: "7 = 2 +5 extraOwn",
				Dani: "1 = 2 -1 extraOthers (Caro)",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Caro → Dani 7",
			"Beto → Dani 2",
		]);
	});

	it("USD in cents: limits and extras keep every cent", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani"],
			companions: { Beto: ["Laura"] },
			adjust: { Ana: { cap: 2501 }, Beto: { extra: 333 }, Dani: { cap: 1 } },
			currency: "USD",
			expenses: [
				{
					name: "Pizza",
					paid: { Caro: 10_001 },
					among: ["Ana", "Beto", "Laura", "Caro", "Dani"],
				},
				{ name: "Soda", paid: { Beto: 707 }, among: ["Ana", "Caro", "Dani"] },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "2125 = 2236 -111 extraOthers (Beto)",
				Beto: "5749 = 4000 +333 extraOwn +1416 capOthers (Dani)",
				Caro: "2833 = 2236 -111 extraOthers (Beto) +708 capOthers (Dani)",
				Dani: "1 = 2236 -111 extraOthers (Beto) -2124 capOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Beto → Caro 5042",
			"Ana → Caro 2125",
			"Dani → Caro 1",
		]);
	});

	it("a total that splits evenly stays even, even when each expense leaves pesos over", () => {
		// 165.000 among three is 55.000 each; Random's limit leaves 115.000 for two.
		const bill = testBill({
			people: ["Oscar", "Cris", "Random"],
			adjust: { Random: { cap: 50_000 } },
			expenses: [
				{ name: "Cerveza", paid: { Cris: 80_000 } },
				{ name: "Carne", paid: { Oscar: 70_000 } },
				{ name: "Taxi", paid: { Oscar: 15_000 } },
			],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Oscar: "57500 = 55000 +2500 capOthers (Random)",
				Cris: "57500 = 55000 +2500 capOthers (Random)",
				Random: "50000 = 55000 -5000 capOwn",
			},
		});
		expect(describeTransfers(bill, getTransfers(bill))).toEqual([
			"Random → Oscar 27500",
			"Random → Cris 22500",
		]);
	});
});

/** Extras come first, then limits: the expected numbers are worked out by hand. */
describe("extras first, then limits", () => {
	const three = (adjust: TestAdjust) =>
		testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust,
			expenses: [{ name: "Cena", paid: { Ana: 270_000 } }],
		});

	it("an extra that takes someone under their limit leaves the limit alone", () => {
		const bill = three({ Ana: { extra: 60_000 }, Caro: { cap: 80_000 } });
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "150000 = 90000 +60000 extraOwn",
				Beto: "60000 = 90000 -30000 extraOthers (Ana)",
				Caro: "60000 = 90000 -30000 extraOthers (Ana)",
			},
		});
	});

	it("an extra that lands someone right on their limit leaves nothing to trim", () => {
		const bill = three({ Ana: { extra: 60_000 }, Caro: { cap: 60_000 } });
		expect(describeSplit(bill).people.Caro).toBe(
			"60000 = 90000 -30000 extraOthers (Ana)",
		);
	});

	it("the giver helps cover what a limit trims", () => {
		const bill = three({ Ana: { extra: 30_000 }, Caro: { cap: 50_000 } });
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "132500 = 90000 +30000 extraOwn +12500 capOthers (Caro)",
				Beto: "87500 = 90000 -15000 extraOthers (Ana) +12500 capOthers (Caro)",
				Caro: "50000 = 90000 -15000 extraOthers (Ana) -25000 capOwn",
			},
		});
	});

	it("two extras, then one limit", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Dani"],
			adjust: {
				Ana: { extra: 30_000 },
				Beto: { extra: 60_000 },
				Dani: { cap: 55_000 },
			},
			expenses: [{ name: "Cena", paid: { Ana: 400_000 } }],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "115000 = 100000 +30000 extraOwn -20000 extraOthers (Beto) +5000 capOthers (Dani)",
				Beto: "155000 = 100000 +60000 extraOwn -10000 extraOthers (Ana) +5000 capOthers (Dani)",
				Caro: "75000 = 100000 -30000 extraOthers (Ana, Beto) +5000 capOthers (Dani)",
				Dani: "55000 = 100000 -30000 extraOthers (Ana, Beto) -15000 capOwn",
			},
		});
	});

	it("a capped host takes the extra for each head, then their limit", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Oscar"],
			companions: { Oscar: ["Laura"] },
			adjust: { Ana: { extra: 30_000 }, Oscar: { cap: 100_000 } },
			expenses: [{ name: "Cena", paid: { Ana: 400_000 } }],
		});
		expect(describeSplit(bill)).toEqual({
			missing: 0,
			people: {
				Ana: "170000 = 100000 +30000 extraOwn +40000 capOthers (Oscar)",
				Beto: "130000 = 100000 -10000 extraOthers (Ana) +40000 capOthers (Oscar)",
				Oscar: "100000 = 200000 -20000 extraOthers (Ana) -80000 capOwn",
			},
		});
	});

	describe("one night, two extras: test has a 312.222 limit, test2 paid it all", () => {
		const night = (extra: number) =>
			testBill({
				people: ["test", "test2", "test3"],
				adjust: { test: { cap: 312_222 }, test3: { extra } },
				expenses: [{ name: "Cena", paid: { test2: 2_590_108 } }],
			});

		it("a small extra still leaves test held at their limit", () => {
			// Regression: with the limit first, this extra took test to 62.222.
			const bill = night(500_000);
			expect(describeSplit(bill)).toEqual({
				missing: 0,
				people: {
					test: "312222 = 863370 -250000 extraOthers (test3) -301148 capOwn",
					test2:
						"763943 = 863369 -250000 extraOthers (test3) +150574 capOthers (test)",
					test3: "1513943 = 863369 +500000 extraOwn +150574 capOthers (test)",
				},
			});
			expect(describeTransfers(bill, getTransfers(bill))).toEqual([
				"test3 → test2 1513943",
				"test → test2 312222",
			]);
		});

		it("a big extra takes test under their limit, so it doesn't apply", () => {
			const bill = night(1_200_000);
			expect(describeSplit(bill)).toEqual({
				missing: 0,
				people: {
					test: "263370 = 863370 -600000 extraOthers (test3)",
					test2: "263369 = 863369 -600000 extraOthers (test3)",
					test3: "2063369 = 863369 +1200000 extraOwn",
				},
			});
			expect(describeTransfers(bill, getTransfers(bill))).toEqual([
				"test3 → test2 2063369",
				"test → test2 263370",
			]);
		});
	});

	describe("someone in no expense puts in for a bill the limits can't cover", () => {
		const short = (extra: number) =>
			testBill({
				people: ["Ana", "Beto", "Eli"],
				adjust: {
					Ana: { cap: 30_000 },
					Beto: { cap: 30_000 },
					Eli: { extra },
				},
				expenses: [
					{ name: "Cena", paid: { Ana: 90_000 }, among: ["Ana", "Beto"] },
				],
			});

		it("covers the gap", () => {
			expect(describeSplit(short(40_000))).toEqual({
				missing: 0,
				people: {
					Ana: "25000 = 45000 -20000 extraOthers (Eli)",
					Beto: "25000 = 45000 -20000 extraOthers (Eli)",
					Eli: "40000 = 0 +40000 extraOwn",
				},
			});
		});

		it("leaves missing what the extra can't cover", () => {
			const bill = short(20_000);
			expect(describeSplit(bill)).toEqual({
				missing: 10_000,
				people: {
					Ana: "30000 = 45000 -10000 extraOthers (Eli) -5000 capOwn",
					Beto: "30000 = 45000 -10000 extraOthers (Eli) -5000 capOwn",
					Eli: "20000 = 0 +20000 extraOwn",
				},
			});
			expect(getTransfers(bill)).toEqual([]);
		});
	});
});

describe("extraMax: the most someone can put in", () => {
	const night = (adjust: TestAdjust) =>
		testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			companions: { Oscar: ["Laura"] },
			adjust,
			expenses: [
				{
					name: "Cena",
					paid: { Ana: 250_000 },
					among: ["Ana", "Beto", "Oscar", "Laura"],
				},
				{ name: "Bar", paid: { Beto: 90_000 }, among: ["Beto", "Caro"] },
			],
		});

	it("is everything the others owe before any limit", () => {
		const bill = night({ Beto: { cap: 70_000 } });
		const max = extraMax(bill, "p1");
		const others = getBalances(bill)
			.filter((entry) => entry.personId !== "p1")
			.reduce((sum, entry) => sum + entry.fairShare, 0);
		expect(max).toBe(others);
	});

	it("putting exactly the max leaves the others owing nothing", () => {
		const bill = night({ Beto: { cap: 70_000 } });
		const max = extraMax(bill, "p1");
		const withMax = night({ Ana: { extra: max }, Beto: { cap: 70_000 } });
		for (const entry of getBalances(withMax)) {
			if (entry.personId !== "p1") {
				expect(entry.share).toBe(0);
			}
		}
	});

	it("counts as if they had already switched to putting more", () => {
		// Ana's own limit stops counting once she puts more: she has no cap left.
		const bill = night({ Ana: { cap: 1 }, Beto: { cap: 70_000 } });
		const withoutLimit = night({ Beto: { cap: 70_000 } });
		expect(extraMax(bill, "p1")).toBe(extraMax(withoutLimit, "p1"));
	});

	it("stops short of shrinking someone else's extra", () => {
		// Ana is in no expense, so past this point Beto's extra has nowhere to go.
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			adjust: { Beto: { extra: 20_000 } },
			expenses: [
				{ name: "Pizza", paid: { Caro: 60_000 }, among: ["Beto", "Caro"] },
			],
		});
		const betoPlaced = (amount: number) => {
			const withAna = testBill({
				people: ["Ana", "Beto", "Caro"],
				adjust: { Ana: { extra: amount }, Beto: { extra: 20_000 } },
				expenses: [
					{ name: "Pizza", paid: { Caro: 60_000 }, among: ["Beto", "Caro"] },
				],
			});
			const beto = getBalances(withAna).find(
				(entry) => entry.personId === "p2",
			);
			return beto?.reasons.find((reason) => reason.kind === "extraOwn")?.amount;
		};
		const max = extraMax(bill, "p1");
		expect(max).toBeGreaterThan(0);
		expect(betoPlaced(max)).toBe(20_000);
		expect(betoPlaced(max + 1)).toBeLessThan(20_000);
	});

	it("can cover what the others' limits leave short", () => {
		const night = (adjust: TestAdjust) =>
			testBill({
				people: ["Ana", "Beto", "Eli"],
				adjust: { Ana: { cap: 1 }, Beto: { cap: 1 }, ...adjust },
				expenses: [
					{ name: "Cena", paid: { Ana: 90_000 }, among: ["Ana", "Beto"] },
				],
			});
		expect(getSplit(night({})).missing).toBe(89_998);
		expect(extraMax(night({}), "p3")).toBe(90_000);
		expect(getSplit(night({ Eli: { extra: 89_998 } })).missing).toBe(0);
	});
});

describe("getBudget: the shared counter", () => {
	const four = (adjust: TestAdjust) =>
		testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust,
			expenses: [
				{
					name: "Restaurante",
					paid: { Ana: 240_000 },
					among: ["Ana", "Beto", "Caro"],
				},
				{
					name: "Bar",
					paid: { Beto: 120_000 },
					among: ["Ana", "Beto", "Caro"],
				},
			],
		});

	it("waits until everyone in an expense has a limit", () => {
		expect(
			getBudget(four({ Ana: { cap: 80_000 }, Beto: { cap: 80_000 } }))
				.isEveryoneCapped,
		).toBe(false);
	});

	it("ignores people who joined nothing", () => {
		// Oscar is in no expense: his missing limit doesn't hide the counter.
		expect(
			getBudget(
				four({
					Ana: { cap: 80_000 },
					Beto: { cap: 80_000 },
					Caro: { cap: 60_000 },
				}),
			),
		).toEqual({
			isEveryoneCapped: true,
			limits: 220_000,
			total: 360_000,
			missing: 140_000,
		});
	});

	it("says nothing is missing once the limits reach the total", () => {
		expect(
			getBudget(
				four({
					Ana: { cap: 80_000 },
					Beto: { cap: 80_000 },
					Caro: { cap: 200_000 },
				}),
			),
		).toEqual({
			isEveryoneCapped: true,
			limits: 360_000,
			total: 360_000,
			missing: 0,
		});
	});

	it("is off with no expenses", () => {
		const bill = testBill({
			people: ["Ana", "Beto"],
			adjust: { Ana: { cap: 1 }, Beto: { cap: 1 } },
		});
		expect(getBudget(bill).isEveryoneCapped).toBe(false);
	});

	it("counts an extra from someone in no expense", () => {
		// Regression: the extra covered the gap, so the counter said «Quedan -$ 89.998».
		const bill = testBill({
			people: ["Ana", "Beto", "Eli"],
			adjust: { Ana: { cap: 1 }, Beto: { cap: 1 }, Eli: { extra: 89_998 } },
			expenses: [
				{ name: "Cena", paid: { Ana: 90_000 }, among: ["Ana", "Beto"] },
			],
		});
		expect(getBudget(bill)).toEqual({
			isEveryoneCapped: true,
			limits: 90_000,
			total: 90_000,
			missing: 0,
		});
	});
});

/**
 * A random night with companions, people left out of some or all expenses,
 * and random limits and extras.
 */
const randomAdjustedNight = (seed: number) => {
	const random = seededRandom(seed);
	const between = betweenOf(random);
	const people = Array.from(
		{ length: between(2, 7) },
		(_, index) => `P${index + 1}`,
	);
	const companions: Record<string, string[]> = {};
	for (const host of people) {
		if (random() < 0.35) {
			companions[host] = Array.from(
				{ length: between(1, 2) },
				(_, index) => `${host}-C${index + 1}`,
			);
		}
	}
	const adjust: TestAdjust = {};
	for (const name of people) {
		const roll = random();
		if (roll < 0.3) {
			adjust[name] = { cap: between(1, 400_000) };
		} else if (roll < 0.5) {
			adjust[name] = { extra: between(1, 400_000) };
		}
	}
	const everyone = people.flatMap((name) => [
		name,
		...(companions[name] ?? []),
	]);
	// Leave the last person out of everything now and then.
	const joinable =
		random() < 0.3
			? everyone.filter((name) => name !== people.at(-1))
			: everyone;
	const expenses: TestExpense[] = Array.from(
		{ length: between(1, 6) },
		(_, index) => ({
			name: `Gasto ${index + 1}`,
			paid: Object.fromEntries(
				pickSome(people, random)
					.slice(0, 2)
					.map((name) => [name, between(1, 600_000)]),
			),
			among: pickSome(joinable, random),
		}),
	);
	return testBill({ people, companions, adjust, expenses });
};

describe("limits and extras: 1000 random nights", () => {
	const seeds = Array.from({ length: 1000 }, (_, index) => index + 1);

	it.each(seeds)("seed %i keeps every rule", (seed) => {
		const bill = randomAdjustedNight(seed);
		const { balances, missing } = getSplit(bill);
		const transfers = getTransfers(bill);
		const total = billTotal(bill);
		const shares = balances.reduce((sum, entry) => sum + entry.share, 0);

		if (missing > 0) {
			// Short: everyone with a part is at their limit, and nobody pays yet.
			expect(transfers).toEqual([]);
			expect(shares + missing).toBe(total);
			return;
		}
		expect(shares).toBe(total);

		for (const [index, entry] of balances.entries()) {
			const adjust = bill.people[index]?.adjust;
			expect(entry.share).toBeGreaterThanOrEqual(0);
			if (adjust?.mode === "cap") {
				expect(entry.share).toBeLessThanOrEqual(adjust.amount);
			}
			// A limit is applied after the extras, so trimming leaves them right on it.
			const kinds = entry.reasons.map((reason) => reason.kind);
			if (adjust?.mode === "cap" && kinds.includes("capOwn")) {
				expect(entry.share).toBe(adjust.amount);
			}
			// The card reads in the order they were applied: extras, then limits.
			const lastExtra = Math.max(
				kinds.indexOf("extraOwn"),
				kinds.indexOf("extraOthers"),
			);
			const firstLimit = kinds.findIndex((kind) => kind.startsWith("cap"));
			if (lastExtra !== -1 && firstLimit !== -1) {
				expect(lastExtra).toBeLessThan(firstLimit);
			}
			// The reason lines explain the whole difference from the fair part.
			const moved = entry.reasons.reduce(
				(sum, reason) => sum + reason.amount,
				0,
			);
			expect(entry.fairShare + moved).toBe(entry.share);
			// The breakdown's expense lines add up to the fair part.
			const parts = entry.parts.reduce((sum, part) => sum + part.amount, 0);
			expect(parts).toBe(entry.fairShare);
			// Someone in no expense owes only their own extra.
			if (entry.heads === 0) {
				const own = entry.reasons.find((reason) => reason.kind === "extraOwn");
				expect(entry.share).toBe(own?.amount ?? 0);
			}
		}

		expectSettles(balances, transfers);
	});
});
