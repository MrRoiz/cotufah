import { useState } from "react";

import { renameBill } from "@/bills/bill-edits";
import { type Bill, MAX_NAME } from "@/bills/contract";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { Input } from "@/ui/input";

/** The bill's name, saved as it is typed; an empty one waits. */
export const BillNameField = ({
	bill,
	lang,
	onChange,
}: {
	bill: Bill;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const messages = getMessages(lang);
	// The field keeps what is typed; the bill only takes a name that is valid.
	const [name, setName] = useState(bill.name);

	const rename = (value: string) => {
		setName(value);
		const trimmed = value.trim();
		if (trimmed) {
			onChange(renameBill(bill, trimmed));
		}
	};

	return (
		<div className="flex flex-col gap-2">
			<label className="font-bold text-lg" htmlFor="bill-name">
				{messages.bills.nameLabel}
			</label>
			<Input
				className="h-14 rounded-xl border-foreground px-4 font-bold text-lg"
				id="bill-name"
				maxLength={MAX_NAME}
				onChange={(event) => rename(event.target.value)}
				value={name}
			/>
		</div>
	);
};
