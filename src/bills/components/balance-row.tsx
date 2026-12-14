import { SlidersHorizontalIcon } from "lucide-react";

import { billMoney } from "@/bills/bill-money";
import type { Bill, Person } from "@/bills/contract";
import { coveredNames } from "@/bills/people";
import type { Balance } from "@/bills/settlement";
import { adjustLine, companionsLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * One person's row: their name with what they put in, their companions or
 * "no entró" under it, then paid, part and balance. While the split can still
 * change the name is a button, marked with sliders, that opens their sheet.
 */
export const BalanceRow = ({
	bill,
	person,
	balance,
	lang,
	isShort,
	onOpen,
}: {
	bill: Bill;
	person: Person;
	balance: Balance;
	lang: Locale;
	/** No balances while the limits don't cover the bill. */
	isShort: boolean;
	/** Opens their sheet; nothing to open once the split is frozen. */
	onOpen: (() => void) | undefined;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const covered = coveredNames(bill, person.id);
	const lines = [
		adjustLine({ bill, adjust: person.adjust, lang }),
		covered.length > 0 ? companionsLine({ names: covered, lang }) : undefined,
		balance.heads === 0 ? messages.bills.notInExpenses : undefined,
	].filter((line) => line !== undefined);
	const name = (
		<>
			<span className="block font-extrabold">{person.name}</span>
			{lines.map((line) => (
				<span
					className="block font-semibold text-muted-foreground text-xs"
					key={line}
				>
					{line}
				</span>
			))}
		</>
	);

	return (
		<tr className="border-border border-t-2">
			<th className="py-1 pr-2 text-left font-normal" scope="row">
				{onOpen === undefined ? (
					<span className="block py-1">{name}</span>
				) : (
					<button
						aria-haspopup="dialog"
						aria-label={interpolate(messages.bills.openAdjust, {
							name: person.name,
						})}
						className="flex min-h-11 w-full items-center gap-1.5 text-left"
						onClick={onOpen}
						type="button"
					>
						<SlidersHorizontalIcon
							aria-hidden="true"
							className="size-4 shrink-0 text-muted-foreground"
							strokeWidth={2.5}
						/>
						<span className="min-w-0">{name}</span>
					</button>
				)}
			</th>
			<td className="py-2 pl-2">{money(balance.paid)}</td>
			<td className="py-2 pl-2">{money(balance.share)}</td>
			<td className="py-2 pl-2">
				{isShort ? (
					<span className="font-extrabold text-muted-foreground">
						<span aria-hidden="true">—</span>
						<span className="sr-only">{messages.bills.noBalance}</span>
					</span>
				) : (
					<span
						className={cn(
							"whitespace-nowrap font-extrabold",
							balance.balance > 0 &&
								"rounded-full border-2 border-foreground bg-accent-lime px-2 text-accent-ink",
						)}
					>
						{balance.balance > 0 ? "+" : null}
						{money(balance.balance)}
					</span>
				)}
			</td>
		</tr>
	);
};
