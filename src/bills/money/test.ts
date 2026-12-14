import { describe, expect, it } from "vitest";

import {
	currencySymbol,
	formatAmountInput,
	formatMoney,
	parseAmount,
} from "@/bills/money";

/** Intl puts a no-break space between "$" and the number in es-CO. */
const plainSpaces = (text: string): string => text.replace(/ /g, " ");

describe("parseAmount", () => {
	it.each([
		["60.000", 60_000],
		["60000", 60_000],
		["60,000", 60_000],
		["$ 1.250.000", 1_250_000],
		["  45 000 ", 45_000],
		// Pesos have no cents, so a final ",5" is a thousands typo, not a decimal.
		["12,5", 125],
	])("pesos: %j → %i", (text, amount) => {
		expect(parseAmount(text, "COP")).toBe(amount);
	});

	it.each([
		["12.50", 1_250],
		["12,50", 1_250],
		["12.5", 1_250],
		["12", 1_200],
		["12.", 1_200],
		[".5", 50],
		["1,250", 125_000],
		["1,250.5", 125_050],
		["1.000,50", 100_050],
		["$ 3,000.99", 300_099],
	])("dollars: %j → %i cents", (text, amount) => {
		expect(parseAmount(text, "USD")).toBe(amount);
	});

	it.each(["", "   ", "abc", "0", "0,00", ".", "$"])("rejects %j", (text) => {
		expect(parseAmount(text, "COP")).toBeNull();
		expect(parseAmount(text, "USD")).toBeNull();
	});

	it("rejects numbers too big to add up exactly", () => {
		expect(parseAmount("99999999999999999999", "COP")).toBeNull();
	});
});

describe("formatMoney", () => {
	it("pesos without decimals, Colombian grouping", () => {
		expect(
			plainSpaces(
				formatMoney({ amount: 1_250_000, currency: "COP", locale: "es" }),
			),
		).toBe("$ 1.250.000");
	});

	it("dollars with cents", () => {
		expect(
			formatMoney({ amount: 125_050, currency: "USD", locale: "en" }),
		).toBe("$1,250.50");
	});

	it("negative balances keep their sign", () => {
		expect(
			plainSpaces(
				formatMoney({ amount: -50_000, currency: "COP", locale: "es" }),
			),
		).toBe("-$ 50.000");
	});
});

describe("formatAmountInput ↔ parseAmount", () => {
	it.each([
		[60_000, "COP", "es"],
		[1_250_000, "COP", "en"],
		[1_250, "USD", "en"],
		[125_050, "USD", "es"],
		[100, "USD", "en"],
	] as const)("%i %s in %s survives a round trip", (amount, currency, locale) => {
		const shown = formatAmountInput({ amount, currency, locale });
		expect(parseAmount(shown, currency)).toBe(amount);
	});
});

describe("currencySymbol", () => {
	it("shows the sign the formatted amounts use", () => {
		expect(currencySymbol({ currency: "COP", locale: "es" })).toBe("$");
		expect(currencySymbol({ currency: "USD", locale: "en" })).toBe("$");
	});
});
