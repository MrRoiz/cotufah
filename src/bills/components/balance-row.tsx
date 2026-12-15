import { ChevronDownIcon } from "lucide-react";

import { billMoney } from "@/bills/bill-money";
import { AmountChip } from "@/bills/components/amount-chip";
import { BalanceBreakdown } from "@/bills/components/balance-breakdown";
import type { Bill, Person } from "@/bills/contract";
import { coveredNames } from "@/bills/people";
import type { Balance, Transfer } from "@/bills/settlement";
import { adjustLine, companionsLine } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * One person's row: their name with what they put in, their companions or
 * "no entró" under it, then paid, part and balance. The name opens and
 * closes their breakdown in a row of its own underneath.
 */
export const BalanceRow = ({
	bill,
	person,
	balance,
	lang,
	isShort,
	transfers,
	isOpen,
	onToggle,
	onAdjust,
}: {
	bill: Bill;
	person: Person;
	balance: Balance;
	lang: Locale;
	/** No balances while the limits don't cover the bill. */
	isShort: boolean;
	transfers: Transfer[];
	isOpen: boolean;
	onToggle: () => void;
	/** Opens their sheet; nothing to open once the split is frozen. */
	onAdjust: (() => void) | undefined;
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

	const breakdownId = `breakdown-${person.id}`;

	return (
		<>
			<tr className="border-border border-t-2">
				<th className="py-1 pr-2 text-left font-normal" scope="row">
					<button
						aria-controls={breakdownId}
						aria-expanded={isOpen}
						className="flex min-h-11 w-full items-center gap-1 text-left"
						onClick={onToggle}
						type="button"
					>
						<span className="min-w-0">{name}</span>
						<ChevronDownIcon
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-muted-foreground transition-transform",
								{
									"rotate-180": isOpen,
								},
							)}
							strokeWidth={2.5}
						/>
					</button>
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
						<BalanceAmount
							amount={money(balance.balance)}
							isOwed={balance.balance > 0}
						/>
					)}
				</td>
			</tr>
			<tr id={breakdownId}>
				<td className="p-0" colSpan={4}>
					{/* Always rendered so it can slide closed too: rows from 0fr to 1fr
					    animate to the content's height, and `inert` keeps a closed one
					    out of focus and screen readers. */}
					<div
						className={cn(
							"grid transition-[grid-template-rows,opacity] duration-300 ease-out",
							{
								"grid-rows-[1fr] opacity-100": isOpen,
								"grid-rows-[0fr] opacity-0": !isOpen,
							},
						)}
						inert={!isOpen}
					>
						<div className="overflow-hidden">
							<div className="pb-3">
								<BalanceBreakdown
									balance={balance}
									bill={bill}
									isShort={isShort}
									lang={lang}
									name={person.name}
									onAdjust={onAdjust}
									transfers={transfers}
								/>
							</div>
						</div>
					</div>
				</td>
			</tr>
		</>
	);
};

/** What someone gets back sits on a lime chip; what they owe stays plain. */
const BalanceAmount = ({
	amount,
	isOwed,
}: {
	amount: string;
	isOwed: boolean;
}) => {
	if (isOwed) {
		return <AmountChip>+{amount}</AmountChip>;
	}
	return <span className="whitespace-nowrap font-extrabold">{amount}</span>;
};
