import { Fragment } from "react";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { coveredNames, findPerson } from "@/bills/people";
import { getBalances } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * What each person paid, what their share was (their companions' included,
 * spelled out in a row below), and the difference.
 */
export const BalancesTable = ({ bill, lang }: { bill: Bill; lang: Locale }) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);

	return (
		<section className="flex flex-col gap-2">
			<h2 className="font-bold text-lg">{messages.bills.balancesTitle}</h2>
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-right text-sm tabular-nums">
					<thead className="text-muted-foreground">
						<tr>
							<th className="py-1 text-left font-bold" scope="col">
								{messages.bills.columnPerson}
							</th>
							<th className="py-1 font-bold" scope="col">
								{messages.bills.columnPaid}
							</th>
							<th className="py-1 font-bold" scope="col">
								{messages.bills.columnShare}
							</th>
							<th className="py-1 font-bold" scope="col">
								{messages.bills.columnBalance}
							</th>
						</tr>
					</thead>
					<tbody>
						{getBalances(bill).map((entry) => {
							const { name } = findPerson(bill, entry.personId);
							const covered = coveredNames(bill, entry.personId);
							const hasCovers = entry.coveredShare > 0;
							return (
								<Fragment key={entry.personId}>
									<tr className="border-border border-t-2">
										<th
											className="py-2 pr-2 text-left font-extrabold"
											scope="row"
										>
											{name}
											{hasCovers ? (
												<span className="ml-1.5 rounded-full bg-accent-plum px-1.5 py-0.5 font-extrabold text-accent-plum-foreground text-xs">
													+{covered.length}
												</span>
											) : null}
										</th>
										<td className="py-2 pl-2">{money(entry.paid)}</td>
										<td className="py-2 pl-2">{money(entry.share)}</td>
										<td className="py-2 pl-2">
											<span
												className={cn(
													"whitespace-nowrap font-extrabold",
													entry.balance > 0 &&
														"rounded-full border-2 border-foreground bg-accent-lime px-2 text-accent-ink",
												)}
											>
												{entry.balance > 0 ? "+" : null}
												{money(entry.balance)}
											</span>
										</td>
									</tr>
									{hasCovers ? (
										<tr>
											<td
												className="pb-2 text-left text-muted-foreground text-xs"
												colSpan={4}
											>
												{interpolate(messages.bills.balanceCovers, {
													share: money(entry.share),
													amount: money(entry.coveredShare),
													names: formatList(lang, covered),
												})}
											</td>
										</tr>
									) : null}
								</Fragment>
							);
						})}
					</tbody>
				</table>
			</div>
		</section>
	);
};
