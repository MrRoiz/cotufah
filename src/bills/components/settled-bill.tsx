import { CheckIcon, LockIcon, Undo2Icon } from "lucide-react";
import { billMoney } from "@/bills/bill-money";
import { ExpenseCard } from "@/bills/components/expense-card";
import { ShareBillButton } from "@/bills/components/share-bill-button";
import type { Bill } from "@/bills/contract";
import { formatDay } from "@/bills/format-day";
import { findPerson } from "@/bills/people";
import { billTotal, getTransfers } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { Button } from "@/ui/button";
import { Kicker } from "@/ui/kicker";

const listClass =
	"flex flex-col divide-y-2 divide-border rounded-xl border-2 border-border bg-card";

/**
 * A settled bill: everything it was, nothing to tap but share and "undo",
 * which takes the last payment back and opens it again.
 */
export const SettledBill = ({
	bill,
	lang,
	settledAt,
	onUndo,
}: {
	bill: Bill;
	lang: Locale;
	settledAt: number;
	onUndo: () => void;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const subtitle = [
		formatDay(bill.createdAt, lang),
		plural(lang, bill.people.length, messages.bills.peopleCount),
		money(billTotal(bill)),
	].join(" · ");

	return (
		<AppShell
			footer={
				<div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5">
					<Button
						className="border-foreground"
						onClick={onUndo}
						size="lg"
						variant="outline"
					>
						<Undo2Icon aria-hidden="true" />
						{messages.bills.undo}
					</Button>
					<ShareBillButton bill={bill} lang={lang} />
				</div>
			}
		>
			<AppPageHeader
				back={
					<BackLink
						label={messages.common.back}
						params={{ lang }}
						to="/$lang/bills"
					/>
				}
				subtitle={subtitle}
				title={bill.name}
			/>

			<div className="flex flex-col gap-5">
				<Kicker>{messages.bills.settled}</Kicker>
				<p className="flex items-center gap-2.5 rounded-xl bg-muted p-3 font-bold text-sm">
					<LockIcon aria-hidden="true" className="size-5 shrink-0" />
					{interpolate(messages.bills.readOnly, {
						date: formatDay(settledAt, lang),
					})}
				</p>

				<section className="flex flex-col gap-2">
					<h2 className="font-bold text-lg">{messages.bills.paymentsTitle}</h2>
					<ul className={listClass}>
						{getTransfers(bill).map((transfer) => (
							<li
								className="flex min-h-12 items-center gap-2.5 px-3.5"
								key={transfer.key}
							>
								<CheckIcon
									aria-hidden="true"
									className="size-4 shrink-0"
									strokeWidth={3}
								/>
								<span className="min-w-0 flex-1 truncate font-bold">
									{interpolate(messages.bills.paidLine, {
										from: findPerson(bill, transfer.fromId).name,
										to: findPerson(bill, transfer.toId).name,
									})}
								</span>
								<strong className="font-extrabold">
									{money(transfer.amount)}
								</strong>
							</li>
						))}
					</ul>
				</section>

				<section className="flex flex-col gap-2">
					<h2 className="font-bold text-lg">{messages.bills.expensesTitle}</h2>
					<div className={listClass}>
						{bill.expenses.map((expense) => (
							<ExpenseCard
								bill={bill}
								expense={expense}
								key={expense.id}
								lang={lang}
							/>
						))}
					</div>
				</section>
			</div>
		</AppShell>
	);
};
