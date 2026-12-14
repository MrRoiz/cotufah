import { billMoney } from "@/bills/bill-money";
import type { Adjust, Bill } from "@/bills/contract";
import { findPerson } from "@/bills/people";
import type { Reason } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";

/** "máx. $40.000" or "+$20.000" next to a name; nothing for the fair part. */
export const adjustLine = ({
	bill,
	adjust,
	lang,
}: {
	bill: Bill;
	adjust: Adjust | undefined;
	lang: Locale;
}): string | undefined => {
	if (!adjust) {
		return undefined;
	}
	const messages = getMessages(lang);
	const amount = billMoney(bill, lang)(adjust.amount);
	return interpolate(
		adjust.mode === "cap" ? messages.bills.chipCap : messages.bills.chipExtra,
		{ amount },
	);
};

/** The toast after "Listo": what someone puts in from now on. */
export const savedLine = ({
	bill,
	name,
	adjust,
	lang,
}: {
	bill: Bill;
	name: string;
	adjust: Adjust | undefined;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	if (!adjust) {
		return interpolate(messages.bills.savedFair, { name });
	}
	return interpolate(
		adjust.mode === "cap" ? messages.bills.savedCap : messages.bills.savedExtra,
		{ name, amount: billMoney(bill, lang)(adjust.amount) },
	);
};

/** Whose part a host pays: up to three names, then "Ana, Beto y 2 más". */
export const companionsLine = ({
	names,
	lang,
}: {
	names: string[];
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	const shown =
		names.length <= 3
			? formatList(lang, names)
			: // A comma, not "y": the "y N más" that follows closes the list.
				interpolate(messages.bills.cardWithMore, {
					names: names.slice(0, 2).join(", "),
					count: names.length - 2,
				});
	return interpolate(messages.bills.cardWith, { names: shown });
};

/** Why a limit or an extra moved someone's part, as one line. */
export const reasonText = ({
	bill,
	reason,
	lang,
}: {
	bill: Bill;
	reason: Reason;
	lang: Locale;
}): string => {
	const messages = getMessages(lang);
	const names = (ids: string[]) =>
		formatList(
			lang,
			ids.map((id) => findPerson(bill, id).name),
		);
	switch (reason.kind) {
		case "capOwn":
			return interpolate(messages.bills.reasonCapOwn, {
				amount: billMoney(bill, lang)(reason.limit),
			});
		case "extraOwn":
			return reason.isPartial
				? messages.bills.reasonExtraPartial
				: messages.bills.reasonExtraOwn;
		case "capOthers":
			return interpolate(messages.bills.reasonCapOthers, {
				names: names(reason.personIds),
			});
		case "extraOthers":
			return interpolate(
				plural(lang, reason.personIds.length, messages.bills.reasonExtraOthers),
				{ names: names(reason.personIds) },
			);
	}
};
