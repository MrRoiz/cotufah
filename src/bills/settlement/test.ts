import { describe, expect, it } from "vitest";

import { MAX_AMOUNT, MAX_EXPENSES, MAX_PEOPLE } from "@/bills/contract";
import {
	billTotal,
	getBalances,
	getTransfers,
	splitAmount,
} from "@/bills/settlement";
import {
	describeTransfers,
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

const pickSome = <Item>(items: Item[], random: () => number): Item[] => {
	const picked = items.filter(() => random() < 0.5);
	const fallback = items[Math.floor(random() * items.length)];
	return picked.length > 0 || fallback === undefined ? picked : [fallback];
};

const randomBill = (seed: number) => {
	const random = seededRandom(seed);
	const between = (low: number, high: number) =>
		low + Math.floor(random() * (high - low + 1));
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

describe("getTransfers: 500 random bills", () => {
	const seeds = Array.from({ length: 500 }, (_, index) => index + 1);

	it.each(seeds)("seed %i settles everyone exactly", (seed) => {
		const bill = randomBill(seed);
		const balances = getBalances(bill);
		const transfers = getTransfers(bill);

		// Every peso paid is someone's share.
		const totalShare = balances.reduce((sum, entry) => sum + entry.share, 0);
		expect(totalShare).toBe(billTotal(bill));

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
	});
});
