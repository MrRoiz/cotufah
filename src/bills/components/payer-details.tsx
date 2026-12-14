import { billMoney } from "@/bills/bill-money";
import { ReasonLine } from "@/bills/components/reason-line";
import type { Bill } from "@/bills/contract";
import { coveredNames } from "@/bills/people";
import type { Balance } from "@/bills/settlement";
import { companionsLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/**
 * Under a payer's card, why their part is what it is: their part against the
 * fair one, their companions, and one line per limit or extra. Nothing when
 * it is just the fair part alone.
 */
export const PayerDetails = ({
	bill,
	balance,
	lang,
}: {
	bill: Bill;
	balance: Balance;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const covered = coveredNames(bill, balance.personId);
	const hasReasons = balance.reasons.length > 0;
	// Others' limits and extras can cancel out: then the part is the fair one.
	const isMoved = balance.share !== balance.fairShare;
	if (!hasReasons && covered.length === 0) {
		return null;
	}
	// The new part is bold inside the sentence, so the sentence is cut around it.
	const fair = { fair: money(balance.fairShare) };
	const [before = "", after = ""] = messages.bills.shareInstead.split("{now}");

	return (
		<div className="flex flex-col gap-1.5 border-border border-t-2 pt-2">
			<div className="flex flex-col">
				{isMoved ? (
					<p className="font-semibold text-muted-foreground text-sm">
						{interpolate(before, fair)}
						<strong className="font-extrabold text-foreground">
							{money(balance.share)}
						</strong>
						{interpolate(after, fair)}
					</p>
				) : null}
				{covered.length > 0 ? (
					<p className="font-semibold text-muted-foreground text-xs">
						{companionsLine({ names: covered, lang })}
					</p>
				) : null}
			</div>
			{hasReasons ? (
				<ul className="flex flex-col gap-1.5">
					{balance.reasons.map((reason) => (
						<ReasonLine
							bill={bill}
							key={reason.kind}
							lang={lang}
							reason={reason}
						/>
					))}
				</ul>
			) : null}
		</div>
	);
};
