import { describe, expect, it } from "vitest";

import { billMoney } from "@/bills/bill-money";
import { getBalances, getSplit, getTransfers } from "@/bills/settlement";
import {
	adjustLine,
	companionsLine,
	reasonText,
	savedLine,
	settleTotal,
	shareRows,
	transferRows,
} from "@/bills/split-lines";
import { testBill } from "@/bills/test-bill";

const bill = testBill({
	people: ["Ana", "Beto", "Caro", "Dani"],
	expenses: [{ name: "Cena", paid: { Dani: 200_000 } }],
	adjust: { Ana: { cap: 20_000 }, Beto: { extra: 30_000 } },
});

// The currency format puts a no-break space after "$".
const pesos = billMoney(bill, "es");

describe("adjustLine and savedLine: what someone puts in", () => {
	it("marks a limit and an extra, and nothing for the fair part", () => {
		const [ana, beto, caro] = bill.people;
		expect(adjustLine({ bill, adjust: ana?.adjust, lang: "es" })).toBe(
			`máx. ${pesos(20_000)}`,
		);
		expect(adjustLine({ bill, adjust: beto?.adjust, lang: "es" })).toBe(
			`+${pesos(30_000)}`,
		);
		expect(adjustLine({ bill, adjust: caro?.adjust, lang: "es" })).toBe(
			undefined,
		);
	});

	it("says it back after saving", () => {
		const cap = { mode: "cap", amount: 20_000 } as const;
		expect(savedLine({ bill, name: "Ana", adjust: cap, lang: "es" })).toBe(
			`Ana pone máximo ${pesos(20_000)}.`,
		);
		expect(
			savedLine({ bill, name: "Caro", adjust: undefined, lang: "en" }),
		).toBe("Caro pays their fair share.");
	});
});

describe("companionsLine: whose part a host pays", () => {
	it("lists up to two names", () => {
		expect(companionsLine({ names: ["Nena"], lang: "es" })).toBe(
			"Con la parte de Nena",
		);
		expect(companionsLine({ names: ["Nena", "Tato"], lang: "es" })).toBe(
			"Con la parte de Nena y Tato",
		);
	});

	it("shortens three or more to two names and a count", () => {
		expect(
			companionsLine({ names: ["Nena", "Tato", "Lulú"], lang: "es" }),
		).toBe("Con la parte de Nena, Tato y 1 más");
		expect(
			companionsLine({ names: ["Nena", "Tato", "Lulú", "Pepe"], lang: "es" }),
		).toBe("Con la parte de Nena, Tato y 2 más");
	});
});

describe("reasonText: why someone's part moved", () => {
	const lines = (name: string, lang: "es" | "en", of = bill) => {
		const index = of.people.findIndex((person) => person.name === name);
		return (
			getSplit(of).balances[index]?.reasons.map((reason) =>
				reasonText({ bill: of, reason, lang }),
			) ?? []
		);
	};

	it("lists the extras before the limits, the order they were applied", () => {
		expect(lines("Ana", "es")).toEqual([
			"Porque Beto pone de más",
			`Su límite es ${pesos(20_000)}`,
		]);
		expect(lines("Beto", "es")).toEqual([
			"Pone de más, encima de lo justo",
			"Por el límite de Ana",
		]);
	});

	it("names the others whose limit and extra moved the part", () => {
		expect(lines("Caro", "es")).toEqual([
			"Porque Beto pone de más",
			"Por el límite de Ana",
		]);
		expect(lines("Caro", "en")).toEqual([
			"Because Beto puts in more",
			"For Ana's limit",
		]);
	});

	it("a limit says the limit, not how much it took off", () => {
		const capped = testBill({
			people: ["Ana", "Beto"],
			expenses: [{ name: "Cena", paid: { Beto: 100_000 } }],
			adjust: { Ana: { cap: 30_000 } },
		});
		expect(lines("Ana", "es", capped)).toEqual([
			`Su límite es ${pesos(30_000)}`,
		]);
	});

	it("several people putting in more read as a plural", () => {
		const givers = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [{ name: "Cena", paid: { Caro: 90_000 } }],
			adjust: { Ana: { extra: 10_000 }, Beto: { extra: 10_000 } },
		});
		expect(lines("Caro", "es", givers)).toEqual([
			"Porque Ana y Beto ponen de más",
		]);
	});
});

describe("shareRows: someone's part of every expense", () => {
	const night = testBill({
		people: ["Ana", "Oscar", "Beto"],
		companions: { Oscar: ["Laura"] },
		expenses: [
			{ name: "Cena", paid: { Ana: 120_000 } },
			{ name: "Taxi", paid: { Oscar: 20_000 }, among: ["Laura", "Ana"] },
		],
	});
	const rows = (personId: string, lang: "es" | "en", of = night) => {
		const balance = getBalances(of).find(
			(entry) => entry.personId === personId,
		);
		return balance ? shareRows({ bill: of, balance, lang }) : [];
	};

	it("says what it cost and how many shared it", () => {
		expect(rows("p1", "es")).toEqual([
			{
				expenseId: "e1",
				name: "Cena",
				isIn: true,
				detail: `${pesos(120_000)} entre 4`,
				each: 30_000,
				isEachExact: true,
				heads: 1,
				amount: 30_000,
			},
			{
				expenseId: "e2",
				name: "Taxi",
				isIn: true,
				detail: `${pesos(20_000)} entre 2`,
				each: 10_000,
				isEachExact: true,
				heads: 1,
				amount: 10_000,
			},
		]);
		expect(rows("p1", "en").map((row) => row.isIn && row.detail)).toEqual([
			`${billMoney(bill, "en")(120_000)} split 4 ways`,
			`${billMoney(bill, "en")(20_000)} split 2 ways`,
		]);
	});

	it("names whose parts a host pays, even when the host sat it out", () => {
		expect(rows("p2", "es")).toEqual([
			{
				expenseId: "e1",
				name: "Cena",
				isIn: true,
				detail: `${pesos(120_000)} entre 4`,
				each: 30_000,
				isEachExact: true,
				heads: 2,
				amount: 60_000,
			},
			{
				expenseId: "e2",
				name: "Taxi",
				isIn: true,
				detail: `${pesos(20_000)} entre 2`,
				each: 10_000,
				isEachExact: true,
				heads: 1,
				amount: 10_000,
			},
		]);
	});

	it("marks the each column as an average when the expense doesn't split evenly", () => {
		const pizza = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [{ name: "Pizza", paid: { Ana: 100_000 } }],
		});
		const amounts = getBalances(pizza).map((balance) => {
			const [row] = shareRows({ bill: pizza, balance, lang: "es" });
			expect(row).toMatchObject({ each: 33_333, isEachExact: false });
			return row?.isIn ? row.amount : 0;
		});
		// The average is the same line for everyone; their own amount is exact.
		expect([...amounts].sort()).toEqual([33_333, 33_333, 33_334]);
	});

	it("keeps the expenses they weren't in", () => {
		expect(rows("p3", "es")[1]).toEqual({
			expenseId: "e2",
			name: "Taxi",
			isIn: false,
		});
	});
});

describe("transferRows and settleTotal: where someone ends up", () => {
	// The design's night: Caro → Ana 50.000, Dani → Ana 20.000, Dani → Beto 30.000.
	const night = testBill({
		people: ["Ana", "Beto", "Caro", "Dani"],
		expenses: [
			{ name: "Restaurante", paid: { Ana: 150_000, Beto: 50_000 } },
			{
				name: "Bar",
				paid: { Beto: 60_000, Caro: 30_000 },
				among: ["Ana", "Beto", "Caro"],
			},
		],
	});
	const line = (of: typeof night, personId: string) =>
		transferRows({
			bill: of,
			personId,
			transfers: getTransfers(of),
			lang: "es",
		}).map(({ label, amount }) => [label, amount]);

	it("lists who they pay, or who pays them, in settling order", () => {
		expect(line(night, "p4")).toEqual([
			["A Ana", 20_000],
			["A Beto", 30_000],
		]);
		expect(line(night, "p1")).toEqual([
			["De Caro", 50_000],
			["De Dani", 20_000],
		]);
	});

	// Caro → Ana is marked: Caro is done, Ana still waits for Dani.
	const [first] = getTransfers(night);
	const marked = { ...night, paidTransfers: first ? [first.key] : [] };
	const total = (of: typeof night, personId: string) => {
		const balance =
			getBalances(of).find((entry) => entry.personId === personId)?.balance ??
			0;
		return settleTotal({
			bill: of,
			personId,
			balance,
			transfers: getTransfers(of),
			lang: "es",
		});
	};

	it("tags a paid transfer only while others are still open", () => {
		expect(line(marked, "p1")).toEqual([
			["De Caro (ya pagó)", 50_000],
			["De Dani", 20_000],
		]);
		expect(line(marked, "p3")).toEqual([["A Ana", 50_000]]);
	});

	it("is empty for someone already even", () => {
		expect(
			transferRows({ bill: night, personId: "p9", transfers: [], lang: "es" }),
		).toEqual([]);
	});

	it("keeps the whole balance, and says what is pending while some is marked", () => {
		expect(total(night, "p4")).toEqual({
			label: "Tiene que poner",
			amount: 50_000,
			pending: 0,
		});
		expect(total(night, "p1")).toEqual({
			label: "Le devuelven",
			amount: 70_000,
			pending: 0,
		});
		expect(total(marked, "p1")).toEqual({
			label: "Le devuelven",
			amount: 70_000,
			pending: 20_000,
		});
		expect(total(marked, "p3")).toEqual({
			label: "Ya pagó",
			amount: 50_000,
			pending: 0,
		});
		const allMarked = {
			...night,
			paidTransfers: getTransfers(night).map(({ key }) => key),
		};
		expect(total(allMarked, "p1")).toEqual({
			label: "Ya le devolvieron",
			amount: 70_000,
			pending: 0,
		});
	});

	it("an even person has no amount", () => {
		const even = testBill({
			people: ["Ana", "Beto"],
			expenses: [{ name: "Taxi", paid: { Ana: 10_000, Beto: 10_000 } }],
		});
		expect(total(even, "p1")).toEqual({
			label: "Queda a paz y salvo",
			amount: 0,
			pending: 0,
		});
	});
});
