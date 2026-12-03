import type { Locale } from "@/config/app";

/** "3 dic" / "Dec 3": when a bill was made or settled. */
export const formatDay = (timestamp: number, locale: Locale): string =>
	new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
		timestamp,
	);
