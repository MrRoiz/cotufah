import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import type { Balance } from "@/bills/settlement";
import { shareRows } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

/**
 * Someone's part of every expense of the bill: how it was cut, what each
 * head pays and their total. An expense they weren't in still gets its row,
 * saying so, so every expense of the bill is accounted for.
 */
export const ShareTable = ({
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
	const eachText = ({
		each,
		isEachExact,
		heads,
	}: {
		each: number;
		isEachExact: boolean;
		heads: number;
	}) => {
		const amount = isEachExact
			? money(each)
			: interpolate(messages.bills.approxAmount, { amount: money(each) });
		return heads > 1
			? interpolate(messages.bills.eachTimes, { each: amount, count: heads })
			: amount;
	};

	return (
		<table className="w-full border-collapse border-border border-b text-right text-sm tabular-nums">
			<thead className="text-muted-foreground text-xs">
				<tr>
					<th className="pb-1 text-left font-bold" scope="col">
						{messages.bills.columnExpense}
					</th>
					<th className="pb-1 pl-2 font-bold" scope="col">
						{messages.bills.columnEach}
					</th>
					<th className="pb-1 pl-2 font-bold" scope="col">
						{messages.bills.columnTotal}
					</th>
				</tr>
			</thead>
			<tbody>
				{shareRows({ bill, balance, lang }).map((row) => (
					<tr className="border-border border-t" key={row.expenseId}>
						<th className="py-2 text-left font-semibold" scope="row">
							{row.name}
							{row.isIn ? (
								<span className="block font-medium text-muted-foreground text-xs">
									{row.detail}
								</span>
							) : null}
						</th>
						{row.isIn ? (
							<>
								<td className="whitespace-nowrap py-2 pl-2 text-muted-foreground">
									{eachText(row)}
								</td>
								<td className="py-2 pl-2 font-semibold">{money(row.amount)}</td>
							</>
						) : (
							<td className="py-2 pl-2 text-muted-foreground" colSpan={2}>
								{messages.bills.notInExpense}
							</td>
						)}
					</tr>
				))}
			</tbody>
		</table>
	);
};
