import type { Bill } from "@/bills/contract";
import { formatMoney } from "@/bills/money";
import type { Locale } from "@/config/app";

/** Formats amounts in the bill's own currency: `money(30000)` → "$ 30.000". */
export const billMoney =
	(bill: Bill, lang: Locale) =>
	(amount: number): string =>
		formatMoney({ amount, currency: bill.currency, locale: lang });
