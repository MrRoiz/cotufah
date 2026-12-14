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
}): string => {
	const digits = fractionDigits[currency];
	const formatter = cachedFormatter(
		`input:${currency}:${locale}`,
		() =>
			new Intl.NumberFormat(numberLocale[locale], {
				minimumFractionDigits: 0,
				maximumFractionDigits: digits,
			}),
	);
	return formatter.format(amount / minorPerUnit(currency));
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
