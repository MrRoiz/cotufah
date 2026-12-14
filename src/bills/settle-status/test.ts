import { describe, expect, it } from "vitest";

import { togglePaid } from "@/bills/bill-edits";
import { billMoney } from "@/bills/bill-money";
import { settleLine, settleStatus } from "@/bills/settle-status";
import { getSplit, getTransfers } from "@/bills/settlement";
import { payEveryTransfer, testBill } from "@/bills/test-bill";
import { getMessages } from "@/i18n";

const bill = testBill({
	people: ["Ana", "Beto", "Caro", "Dani"],
	expenses: [{ name: "Cena", paid: { Dani: 200_000 } }],
	adjust: { Ana: { cap: 20_000 }, Beto: { extra: 30_000 } },
});

// The currency format puts a no-break space after "$".
const pesos = billMoney(bill, "es");

describe("settleLine: the line under the settle button", () => {
	it("counts the transfers, then the payments made once one is marked", () => {
		expect(settleLine({ bill, lang: "es" })).toBe(
			`${pesos(200_000)} en total · 3 transferencias`,
		);
		const [first] = getTransfers(bill);
		const marked = togglePaid({ bill, key: first?.key ?? "", now: 1 });
		expect(settleLine({ bill: marked, lang: "es" })).toBe(
			`${pesos(200_000)} en total · 1 de 3 pagos hechos`,
		);
	});

	it("says how much is short when the limits don't cover the bill", () => {
		const short = testBill({
			people: ["Ana", "Beto"],
			expenses: [{ name: "Cena", paid: { Ana: 100_000 } }],
			adjust: { Ana: { cap: 40_000 }, Beto: { cap: 30_000 } },
		});
		expect(settleLine({ bill: short, lang: "es" })).toBe(
			`${pesos(100_000)} en total · faltan ${pesos(30_000)}`,
		);
	});

	it("says there is nothing yet without expenses", () => {
		const empty = testBill({ people: ["Ana", "Beto"] });
		expect(settleLine({ bill: empty, lang: "en" })).toBe(
			getMessages("en").bills.nothingToSettle,
		);
	});
});

describe("settleStatus: where the settling stands", () => {
	it("a bill with every payment marked but still open says so", () => {
		// Bills reopened by an older version can be in this state.
		const reopened = { ...payEveryTransfer(bill, 1), settledAt: undefined };
		expect(
			settleStatus({ bill: reopened, split: getSplit(reopened), lang: "es" }),
		).toBe(getMessages("es").bills.allMarked);
	});
});
