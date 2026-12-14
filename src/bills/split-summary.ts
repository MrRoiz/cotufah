import { type Currency, formatMoney } from "@/bills/money";
import { averageShare } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/** "Split between 3 · $30,000 each", or "≈ $33,333 each" when it doesn't split evenly. */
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
	const average = averageShare(total, count);
	const amount = formatMoney({
		amount: average.amount,
		currency,
		locale: lang,
	});
	const each = interpolate(messages.bills.eachShare, {
		amount: average.isExact
			? amount
			: interpolate(messages.bills.approxAmount, { amount }),
	});
	return `${split} · ${each}`;
};
