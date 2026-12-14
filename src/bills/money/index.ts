import type { Locale } from "@/config/app";

export const currencies = ["COP", "USD"] as const;

export type Currency = (typeof currencies)[number];

/** A new bill counts in the money of the language it was made in. */
export const defaultCurrency: Record<Locale, Currency> = {
	es: "COP",
	en: "USD",
};

/** Pesos are never split into cents in practice; dollars are. */
const fractionDigits: Record<Currency, number> = {
	COP: 0,
	USD: 2,
};

const numberLocale: Record<Locale, string> = {
	es: "es-CO",
	en: "en-US",
};

const minorPerUnit = (currency: Currency): number =>
	10 ** fractionDigits[currency];

/** Building an Intl formatter is costly and lists render many amounts. */
const formatters = new Map<string, Intl.NumberFormat>();

const cachedFormatter = (
	key: string,
	create: () => Intl.NumberFormat,
): Intl.NumberFormat => {
	const cached = formatters.get(key);
	if (cached) {
		return cached;
	}
	const formatter = create();
	formatters.set(key, formatter);
	return formatter;
};

const moneyFormatter = (currency: Currency, locale: Locale) =>
	cachedFormatter(
		`money:${currency}:${locale}`,
		() =>
			new Intl.NumberFormat(numberLocale[locale], {
				style: "currency",
				currency,
				minimumFractionDigits: fractionDigits[currency],
				maximumFractionDigits: fractionDigits[currency],
			}),
	);

export const formatMoney = ({
	amount,
	currency,
	locale,
}: {
	amount: number;
	currency: Currency;
	locale: Locale;
}): string =>
	moneyFormatter(currency, locale).format(amount / minorPerUnit(currency));

/** The sign an amount field shows before the number: "$" for pesos and dollars. */
export const currencySymbol = ({
	currency,
	locale,
}: {
	currency: Currency;
	locale: Locale;
}): string => {
	const parts = moneyFormatter(currency, locale).formatToParts(0);
	const symbol = parts.find((part) => part.type === "currency")?.value;
	if (symbol === undefined) {
		throw new Error(`No currency sign for ${currency} in ${locale}`);
	}
	return symbol;
};

/** The amount as typed into a field, before the field shows it again. */
export const formatAmountInput = ({
	amount,
	currency,
	locale,
}: {
	amount: number;
	currency: Currency;
	locale: Locale;
}): string =>
	inputFormatter(currency, locale).format(amount / minorPerUnit(currency));

const inputFormatter = (currency: Currency, locale: Locale) =>
	cachedFormatter(
		`input:${currency}:${locale}`,
		() =>
			new Intl.NumberFormat(numberLocale[locale], {
				minimumFractionDigits: 0,
				maximumFractionDigits: fractionDigits[currency],
			}),
	);

/** The language's decimal mark, or nothing for a currency without cents. */
const decimalMark = (currency: Currency, locale: Locale): string | undefined =>
	inputFormatter(currency, locale)
		.formatToParts(1.5)
		.find((part) => part.type === "decimal")?.value;

/** Past 15 digits a number stops being exact; no bill gets near it. */
const MAX_TYPED_DIGITS = 15;

/**
 * What someone is typing, grouped as they type: "1250000" becomes
 * "1.250.000" in Spanish and "1,250,000" in English. Only the language's
 * decimal mark starts cents, and only in a currency that has them; any other
 * mark is dropped, and the groups are put back where they belong.
 */
export const formatTypedAmount = ({
	text,
	currency,
	locale,
}: {
	text: string;
	currency: Currency;
	locale: Locale;
}): string => {
	const formatter = inputFormatter(currency, locale);
	const mark = decimalMark(currency, locale);
	const markAt = mark === undefined ? -1 : text.indexOf(mark);
	const wholeText = markAt === -1 ? text : text.slice(0, markAt);
	const whole = wholeText
		.replace(/\D/g, "")
		.replace(/^0+(?=\d)/, "")
		.slice(0, MAX_TYPED_DIGITS);

	if (mark === undefined || markAt === -1) {
		return whole === "" ? "" : formatter.format(Number(whole));
	}
	const cents = text
		.slice(markAt + 1)
		.replace(/\D/g, "")
		.slice(0, fractionDigits[currency]);
	const wholeShown = formatter.format(Number(whole || "0"));
	return `${wholeShown}${mark}${cents}`;
};

/**
 * A "." or "," someone just typed, in a currency with cents: they mean the
 * decimal point, whatever their keyboard's mark, so it becomes the
 * language's own before the amount is grouped.
 */
export const asDecimalMark = ({
	text,
	at,
	currency,
	locale,
}: {
	text: string;
	at: number;
	currency: Currency;
	locale: Locale;
}): string => {
	const mark = decimalMark(currency, locale);
	const isMark = text[at] === "." || text[at] === ",";
	if (mark === undefined || !isMark) {
		return text;
	}
	return `${text.slice(0, at)}${mark}${text.slice(at + 1)}`;
};

/**
 * Pasted text read the way any amount is ("$1,250.50", "1.250,5"), then
 * shown grouped in the language; what doesn't read as an amount is grouped
 * as typed.
 */
export const formatPastedAmount = ({
	text,
	currency,
	locale,
}: {
	text: string;
	currency: Currency;
	locale: Locale;
}): string => {
	const amount = parseAmount(text, currency);
	return amount === null
		? formatTypedAmount({ text, currency, locale })
		: formatAmountInput({ amount, currency, locale });
};

/**
 * Reads what someone typed ("60.000", "60000", "12,50", "$ 1,250.5") as an
 * integer in the currency's smallest unit, or `null` when it is not a
 * positive amount. A `.` or `,` followed by one or two final digits is the
 * decimal mark for currencies that have cents; every other mark groups
 * thousands.
 */
export const parseAmount = (
	text: string,
	currency: Currency,
): number | null => {
	const cleaned = text.replace(/[^\d.,]/g, "");
	const digits = fractionDigits[currency];
	const decimal = digits > 0 ? cleaned.match(/[.,](\d{1,2})$/) : null;
	const wholePart = decimal ? cleaned.slice(0, decimal.index) : cleaned;
	const whole = wholePart.replace(/[.,]/g, "");
	const fraction = (decimal?.[1] ?? "").padEnd(digits, "0");
	const amountDigits = `${whole}${fraction}`;

	if (!/^\d+$/.test(amountDigits)) {
		return null;
	}
	const amount = Number(amountDigits);
	const isPositive = Number.isSafeInteger(amount) && amount > 0;
	return isPositive ? amount : null;
};

/** Which phone keyboard an amount field asks for. */
export const amountInputMode = (currency: Currency): "decimal" | "numeric" =>
	fractionDigits[currency] > 0 ? "decimal" : "numeric";
