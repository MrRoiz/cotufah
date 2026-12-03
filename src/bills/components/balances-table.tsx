import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { findPerson } from "@/bills/people";
import { getBalances } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

/** What each person paid, what their share was, and the difference. */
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
						{getBalances(bill).map((entry) => (
							<tr className="border-border border-t-2" key={entry.personId}>
								<th className="py-2 pr-2 text-left font-extrabold" scope="row">
									{findPerson(bill, entry.personId).name}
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
						))}
					</tbody>
				</table>
			</div>
		</section>
	);
};
