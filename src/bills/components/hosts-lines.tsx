import { isFrozen } from "@/bills/bill-edits";
import type { Bill } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";

/** Under the chips: a line per person who pays for others, or a hint that anyone can. */
export const HostsLines = ({ bill, lang }: { bill: Bill; lang: Locale }) => {
	const messages = getMessages(lang);
	const hosts = bill.people.filter((person) => person.companions.length > 0);
	if (hosts.length === 0) {
		// The hint leads to a sheet that adds companions, which a frozen split can't.
		return bill.people.length > 0 && !isFrozen(bill) ? (
			<p className="text-muted-foreground text-sm">
				{messages.bills.companionsHint}
			</p>
		) : null;
	}
	return hosts.map((host) => (
		<p className="text-muted-foreground text-sm" key={host.id}>
			{interpolate(messages.bills.paysAlsoFor, { name: host.name })}{" "}
			<strong className="text-foreground">
				{formatList(
					lang,
					host.companions.map((companion) => companion.name),
				)}
			</strong>
			.
		</p>
	));
};
