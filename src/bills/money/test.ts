import { describe, expect, it } from "vitest";

import {
	asDecimalMark,
	currencySymbol,
	formatAmountInput,
	formatMoney,
	formatPastedAmount,
	formatTypedAmount,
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

describe("formatTypedAmount", () => {
	it.each([
		["1250000", "COP", "es", "1.250.000"],
		["1250000", "COP", "en", "1,250,000"],
		["1.250.0000", "COP", "es", "12.500.000"],
		["$ 60.000", "COP", "es", "60.000"],
		["60,5", "COP", "es", "605"],
		["007", "COP", "es", "7"],
		["", "COP", "es", ""],
		["abc", "COP", "es", ""],
		["1250.5", "USD", "en", "1,250.5"],
		["1250.", "USD", "en", "1,250."],
		[".5", "USD", "en", "0.5"],
		["1250.555", "USD", "en", "1,250.55"],
		// Past 15 digits a number stops being exact, so typing stops there.
		["1234567890123456789", "COP", "es", "123.456.789.012.345"],
		["1250,50", "USD", "es", "1.250,50"],
		["12.5", "USD", "es", "125"],
	] as const)("%j in %s (%s) shows as %j", (text, currency, locale, shown) => {
		expect(formatTypedAmount({ text, currency, locale })).toBe(shown);
	});

	it.each([
		["1250000", "COP", "es", 1_250_000],
		["1250000", "COP", "en", 1_250_000],
		["1250.5", "USD", "en", 125_050],
		["1250,5", "USD", "es", 125_050],
		["1250", "USD", "es", 125_000],
	] as const)("%j in %s (%s) still reads as %i", (text, currency, locale, amount) => {
		const shown = formatTypedAmount({ text, currency, locale });
		expect(parseAmount(shown, currency)).toBe(amount);
	});

	it("leaves what it shows as it is", () => {
		const shown = formatTypedAmount({
			text: "1234567,8",
			currency: "USD",
			locale: "es",
		});
		expect(
			formatTypedAmount({ text: shown, currency: "USD", locale: "es" }),
		).toBe(shown);
	});
});

describe("asDecimalMark", () => {
	it.each([
		// A dollar bill in Spanish, typed on a keyboard that only has ".".
		["12.", 2, "USD", "es", "12,"],
		// A dollar bill in English, typed on a keyboard that only has ",".
		["12,", 2, "USD", "en", "12."],
		["12,", 2, "USD", "es", "12,"],
		// Pesos have no cents: the mark stays, and grouping drops it.
		["12.", 2, "COP", "es", "12."],
		["125", 2, "USD", "es", "125"],
	] as const)("%j at %i in %s (%s) becomes %j", (text, at, currency, locale, marked) => {
		expect(asDecimalMark({ text, at, currency, locale })).toBe(marked);
	});

	it("keeps the cents someone typed with the other keyboard's mark", () => {
		const marked = asDecimalMark({
			text: "12.",
			at: 2,
			currency: "USD",
			locale: "es",
		});
		const shown = formatTypedAmount({
			text: `${marked}50`,
			currency: "USD",
			locale: "es",
		});
		expect(shown).toBe("12,50");
		expect(parseAmount(shown, "USD")).toBe(1_250);
	});
});

describe("formatPastedAmount", () => {
	it.each([
		["$1,250.50", "USD", "es", "1.250,5", 125_050],
		["1.250,50", "USD", "en", "1,250.5", 125_050],
		["$ 60.000", "COP", "es", "60.000", 60_000],
		["abc", "COP", "es", "", null],
	] as const)("%j in %s (%s) shows as %j", (text, currency, locale, shown, amount) => {
		const pasted = formatPastedAmount({ text, currency, locale });
		expect(pasted).toBe(shown);
		expect(parseAmount(pasted, currency)).toBe(amount);
	});
});
