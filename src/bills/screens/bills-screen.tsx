import { useNavigate } from "@tanstack/react-router";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState } from "react";

import { BillCard } from "@/bills/components/bill-card";
import { BillsEmpty } from "@/bills/components/bills-empty";
import { formatDay } from "@/bills/format-day";
import { useSavedBills } from "@/bills/hooks/use-saved-bills";
import { createBill } from "@/bills/saved-bills";
import { writeError } from "@/bills/write-error";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { BottomNav } from "@/layout/bottom-nav";
import { Button } from "@/ui/button";
import { TabPageHeader } from "@/ui/tab-page-header";

/** The bills tab: a new bill opens straight in its editor, already saved. */
export const BillsScreen = ({ lang }: { lang: Locale }) => {
	const messages = getMessages(lang);
	const navigate = useNavigate();
	const { bills, save, remove } = useSavedBills();
	const [error, setError] = useState<string | null>(null);
	// Saved before navigating, so it would flash in the list while the bill route loads.
	const [openingId, setOpeningId] = useState<string | null>(null);
	const isOpening = openingId !== null;
	const listedBills = bills.filter((bill) => bill.id !== openingId);

	const create = () => {
		const now = Date.now();
		const bill = createBill({
			locale: lang,
			name: interpolate(messages.bills.defaultName, {
				date: formatDay(now, lang),
			}),
			now,
		});
		setOpeningId(bill.id);
		const failure = save(bill);
		if (failure) {
			setOpeningId(null);
			setError(writeError(failure, lang));
			return;
		}
		navigate({
			to: "/$lang/bills/$billId",
			params: { lang, billId: bill.id },
		});
	};

	const removeBill = (id: string) => {
		setError(remove(id) ? messages.bills.removeError : null);
	};

	return (
		<AppShell footer={<BottomNav lang={lang} />}>
			<TabPageHeader
				subtitle={messages.bills.subtitle}
				title={messages.bills.title}
			/>

			<div className="flex flex-col gap-4">
				<Button
					aria-busy={isOpening}
					className="w-full rounded-xl"
					disabled={isOpening}
					onClick={create}
					size="lg"
					type="button"
					variant="sticker"
				>
					{isOpening ? (
						<Loader2Icon aria-hidden="true" className="animate-spin" />
					) : (
						<PlusIcon aria-hidden="true" />
					)}
					{messages.bills.create}
				</Button>

				{error ? (
					<p className="font-bold text-destructive text-sm" role="alert">
						{error}
					</p>
				) : null}

				{listedBills.length > 0 ? (
					<ul className="flex flex-col gap-3">
						{listedBills.map((bill) => (
							<BillCard
								bill={bill}
								key={bill.id}
								lang={lang}
								onRemove={() => removeBill(bill.id)}
							/>
						))}
					</ul>
				) : (
					<BillsEmpty lang={lang} />
				)}
			</div>
		</AppShell>
	);
};
