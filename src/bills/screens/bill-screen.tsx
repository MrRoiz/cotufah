import { undoLastPaid } from "@/bills/bill-edits";
import { BillEditor } from "@/bills/components/bill-editor";
import { BillNotFound } from "@/bills/components/bill-not-found";
import { SettledBill } from "@/bills/components/settled-bill";
import { useSavedBill } from "@/bills/hooks/use-saved-bill";
import type { Locale } from "@/config/app";

/** One bill: editable while someone still owes, read-only once settled. */
export const BillScreen = ({
	lang,
	billId,
}: {
	lang: Locale;
	billId: string;
}) => {
	const { bill, update, error } = useSavedBill({ billId, lang });

	if (!bill) {
		return <BillNotFound lang={lang} />;
	}

	if (bill.settledAt !== undefined) {
		return (
			<SettledBill
				bill={bill}
				lang={lang}
				onUndo={() => update(undoLastPaid({ bill, now: Date.now() }))}
				settledAt={bill.settledAt}
			/>
		);
	}

	return <BillEditor bill={bill} error={error} lang={lang} onChange={update} />;
};
