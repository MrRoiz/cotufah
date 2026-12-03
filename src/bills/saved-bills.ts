import { type Bill, billSchema, MAX_BILLS } from "@/bills/contract";
import { defaultCurrency } from "@/bills/money";
import type { Locale } from "@/config/app";
import { createLocalListStore } from "@/lib/local-list-store";
import { newId } from "@/lib/new-id";

/** Brand-free key: a rename must not lose anyone's bills. */
const STORAGE_KEY = "app.bills";

const store = createLocalListStore({
	key: STORAGE_KEY,
	schema: billSchema,
	max: MAX_BILLS,
});

export const {
	subscribe: subscribeSavedBills,
	getSnapshot: getSavedBillsSnapshot,
	getServerSnapshot: getSavedBillsServerSnapshot,
	save: saveBill,
	remove: removeBill,
} = store;

export const findSavedBill = (id: string): Bill | undefined =>
	getSavedBillsSnapshot().find((bill) => bill.id === id);

/** An empty bill in the money of the language it is made in. */
export const createBill = ({
	locale,
	name,
	now,
}: {
	locale: Locale;
	name: string;
	now: number;
}): Bill => ({
	id: newId(),
	name,
	currency: defaultCurrency[locale],
	createdAt: now,
	people: [],
	expenses: [],
	paidTransfers: [],
});
