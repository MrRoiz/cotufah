import { type Currency, formatMoney } from "@/bills/money";
import { splitAmount } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/**
 * "Split between 3 · $30,000 each". With a leftover unit some pay one more;
 * the line shows the larger part.
 */
export const splitSummary = ({
	lang,
	total,
	count,
	peopleCount,
	currency,
}: {
	lang: Locale;
	total: number;
	count: number;
	peopleCount: number;
	currency: Currency;
}): string => {
	const messages = getMessages(lang);
	const split = interpolate(
		count === peopleCount ? messages.bills.splitAll : messages.bills.splitSome,
		{ count },
	);
	const each = interpolate(messages.bills.eachShare, {
		amount: formatMoney({
			amount: splitAmount(total, count)[0] ?? 0,
			currency,
			locale: lang,
		}),
	});
	return `${split} · ${each}`;
};
