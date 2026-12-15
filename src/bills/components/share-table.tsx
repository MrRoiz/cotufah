import type { ReceiptShareRow } from "@/bills/receipt";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";

/**
 * Someone's part of every expense of the bill: how it was cut, what each
 * head pays and their total. An expense they weren't in still gets its row,
 * saying so, so every expense of the bill is accounted for.
 */
export const ShareTable = ({
	rows,
	lang,
}: {
	rows: ReceiptShareRow[];
	lang: Locale;
}) => {
	const messages = getMessages(lang);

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
				{rows.map((row) => (
					<tr className="border-border border-t" key={row.key}>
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
									{row.each}
								</td>
								<td className="py-2 pl-2 font-semibold">{row.amount}</td>
							</>
						) : (
							<td className="py-2 pl-2 text-muted-foreground" colSpan={2}>
								{row.note}
							</td>
						)}
					</tr>
				))}
			</tbody>
		</table>
	);
};
