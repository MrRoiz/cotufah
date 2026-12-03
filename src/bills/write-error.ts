import { MAX_BILLS } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import type { StorageWriteFailure } from "@/lib/local-list-store";

/** What to tell someone when a bill could not be stored on this phone. */
export const writeError = (
	failure: StorageWriteFailure,
	lang: Locale,
): string => {
	const messages = getMessages(lang);
	return failure === "limit"
		? interpolate(messages.bills.limitError, { max: MAX_BILLS })
		: messages.bills.saveError;
};
