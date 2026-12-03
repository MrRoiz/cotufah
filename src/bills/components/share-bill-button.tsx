import { QrCodeIcon } from "lucide-react";
import { useState } from "react";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { billTotal } from "@/bills/settlement";
import { encodeBill } from "@/bills/share-bill";
import type { Locale } from "@/config/app";
import { getMessages, interpolate, plural } from "@/i18n";
import { Button } from "@/ui/button";
import { ShareLinkSheet } from "@/ui/share-link-sheet";

/**
 * "Share" and the sheet it opens. The bill travels inside the URL: the other
 * phone confirms and keeps its own copy.
 */
export const ShareBillButton = ({
	bill,
	lang,
}: {
	bill: Bill;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const [isSharing, setIsSharing] = useState(false);
	const money = billMoney(bill, lang);
	const description = [
		plural(lang, bill.people.length, messages.bills.peopleCount),
		money(billTotal(bill)),
	].join(" · ");

	return (
		<>
			<Button onClick={() => setIsSharing(true)} size="lg" variant="sticker">
				<QrCodeIcon aria-hidden="true" />
				{messages.bills.share}
			</Button>

			{isSharing ? (
				<ShareLinkSheet
					copy={{
						kicker: messages.bills.shareKicker,
						title: bill.name,
						description,
						qrAlt: interpolate(messages.bills.shareTitle, { name: bill.name }),
						steps: messages.bills.shareSteps,
						tooLongForQr: messages.bills.shareTooBig,
						privacy: messages.bills.sharePrivacy,
					}}
					encode={encodeBill}
					importPath="bills/import"
					item={bill}
					lang={lang}
					onClose={() => setIsSharing(false)}
				/>
			) : null}
		</>
	);
};
