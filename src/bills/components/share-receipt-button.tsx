import { Share2Icon } from "lucide-react";
import { useState } from "react";

import type { Receipt } from "@/bills/receipt";
import { drawReceipt } from "@/bills/receipt-image";
import { app, type Locale } from "@/config/app";
import { siteHost } from "@/config/site";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";

/**
 * Draws the receipt as a PNG and hands it to the phone's share menu; where
 * the browser can't share files, it downloads instead.
 */
export const ShareReceiptButton = ({
	receipt,
	name,
	lang,
}: {
	receipt: Receipt;
	name: string;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const [isDrawing, setIsDrawing] = useState(false);

	const share = async () => {
		setIsDrawing(true);
		try {
			const image = await drawReceipt({
				receipt,
				watermark: siteHost(),
				brand: { name: app.name, label: messages.nav.bills },
			});
			const file = new File(
				[image],
				interpolate(messages.bills.receiptFileName, { name }),
				{ type: image.type },
			);
			await shareOrDownload({ file, title: receipt.title });
		} finally {
			setIsDrawing(false);
		}
	};

	return (
		<Button
			aria-label={messages.bills.shareReceipt}
			className="border-foreground"
			disabled={isDrawing}
			onClick={share}
			variant="outline"
		>
			<Share2Icon aria-hidden="true" />
			{messages.bills.shareReceiptShort}
		</Button>
	);
};

const shareOrDownload = async ({
	file,
	title,
}: {
	file: File;
	title: string;
}) => {
	const canShareFile = navigator.canShare?.({ files: [file] }) ?? false;
	if (!canShareFile) {
		download(file);
		return;
	}
	try {
		await navigator.share({ files: [file], title });
	} catch (error) {
		// Closing the share menu is not a failure.
		const isClosed =
			error instanceof DOMException && error.name === "AbortError";
		if (!isClosed) {
			throw error;
		}
	}
};

const download = (file: File) => {
	const url = URL.createObjectURL(file);
	const link = document.createElement("a");
	link.href = url;
	link.download = file.name;
	link.click();
	URL.revokeObjectURL(url);
};
