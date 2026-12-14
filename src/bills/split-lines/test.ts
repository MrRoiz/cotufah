import { describe, expect, it } from "vitest";

import { billMoney } from "@/bills/bill-money";
import { getSplit } from "@/bills/settlement";
import {
	adjustLine,
	companionsLine,
	reasonText,
	savedLine,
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
	it("lists up to three names", () => {
		expect(companionsLine({ names: ["Nena", "Tato"], lang: "es" })).toBe(
			"Con la parte de Nena y Tato",
		);
		expect(
			companionsLine({ names: ["Nena", "Tato", "Lulú"], lang: "es" }),
		).toBe("Con la parte de Nena, Tato y Lulú");
	});

	it("shortens four or more to two names and a count", () => {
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
