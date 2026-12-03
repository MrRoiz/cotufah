import { Link } from "@tanstack/react-router";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { findSavedBill, saveBill } from "@/bills/saved-bills";
import { billTotal } from "@/bills/settlement";
import { decodeBill } from "@/bills/share-bill";
import { writeError } from "@/bills/write-error";
import { app, type Locale } from "@/config/app";
import { getMessages, plural } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { Button } from "@/ui/button";
import { Kicker } from "@/ui/kicker";
import { type ShareImportStatus, useShareImport } from "@/ui/use-share-import";

const isBillSaved = (bill: Bill): boolean =>
	findSavedBill(bill.id) !== undefined;

/** A bill that arrived by link: preview it, add it, then open it. */
export const BillImportScreen = ({
	lang,
	payload,
}: {
	lang: Locale;
	payload: string;
}) => {
	const messages = getMessages(lang);
	const {
		status,
		item: bill,
		exists,
		add,
	} = useShareImport({
		payload,
		decode: decodeBill,
		isSaved: isBillSaved,
		save: saveBill,
	});

	const titles: Record<ShareImportStatus, string> = {
		loading: "",
		confirm: messages.bills.importConfirmTitle,
		ok: bill?.name ?? "",
		invalid: messages.bills.importFailedTitle,
		limit: messages.bills.importSaveTitle,
		storage: messages.bills.importSaveTitle,
	};
	const bodies: Record<ShareImportStatus, string> = {
		loading: "",
		confirm: messages.bills.importConfirmBody,
		ok: "",
		invalid: messages.bills.importFailedBody,
		limit: writeError("limit", lang),
		storage: writeError("storage", lang),
	};
	const isDone = status !== "loading" && status !== "confirm";

	const describe = (shared: Bill): string => {
		const money = billMoney(shared, lang);
		return [
			plural(lang, shared.people.length, messages.bills.peopleCount),
			plural(lang, shared.expenses.length, messages.bills.expenseCount),
			money(billTotal(shared)),
		].join(" · ");
	};

	return (
		<AppShell
			footer={
				status === "confirm" ? (
					<div className="flex flex-col gap-2">
						<Button onClick={add} size="lg" variant="sticker">
							{messages.bills.importAdd}
						</Button>
						<Button asChild size="lg" variant="outline">
							<Link params={{ lang }} to="/$lang">
								{messages.bills.importCancel}
							</Link>
						</Button>
					</div>
				) : undefined
			}
		>
			<div className="flex flex-1 flex-col justify-center gap-4 pb-16">
				<Kicker>{app.name}</Kicker>
				<h1 className="font-display text-4xl uppercase">{titles[status]}</h1>

				{status === "confirm" && bill ? (
					<div className="flex flex-col gap-1 rounded-xl border-2 border-foreground bg-card p-4 shadow-sticker-sm">
						<p className="break-words font-bold">{bill.name}</p>
						<p className="text-muted-foreground text-sm">{describe(bill)}</p>
					</div>
				) : null}

				{bodies[status] ? (
					<p className="text-muted-foreground">{bodies[status]}</p>
				) : null}

				{status === "confirm" && exists ? (
					<p className="rounded-lg border-2 border-border bg-card p-3 text-muted-foreground text-sm">
						{messages.bills.importExists}
					</p>
				) : null}

				{isDone ? (
					<div className="mt-2 flex flex-col gap-2">
						{status === "ok" && bill ? (
							<Button asChild variant="sticker">
								<Link
									params={{ lang, billId: bill.id }}
									to="/$lang/bills/$billId"
								>
									{messages.bills.importSee}
								</Link>
							</Button>
						) : null}
						<Button asChild variant={status === "ok" ? "outline" : "sticker"}>
							<Link params={{ lang }} to="/$lang">
								{messages.bills.importHome}
							</Link>
						</Button>
					</div>
				) : null}
			</div>
		</AppShell>
	);
};
