import { useSyncExternalStore } from "react";

import {
	getSavedBillsServerSnapshot,
	getSavedBillsSnapshot,
	removeBill,
	saveBill,
	subscribeSavedBills,
} from "@/bills/saved-bills";

/** Bills on this phone, in sync across every mounted screen and tab. */
export const useSavedBills = () => ({
	bills: useSyncExternalStore(
		subscribeSavedBills,
		getSavedBillsSnapshot,
		getSavedBillsServerSnapshot,
	),
	save: saveBill,
	remove: removeBill,
});
