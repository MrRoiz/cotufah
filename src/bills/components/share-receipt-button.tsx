import { Loader2Icon, Share2Icon } from "lucide-react";
import { useState } from "react";
import { ReceiptImageSheet } from "@/bills/components/receipt-image-sheet";
import type { Receipt } from "@/bills/receipt";
import { drawReceipt } from "@/bills/receipt-image";
import { app, type Locale } from "@/config/app";
import { siteHost } from "@/config/site";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";

/**
 * Draws the receipt as a PNG and hands it to the phone's share menu. Where the
 * browser can't share files, or refuses to, the image opens in a sheet instead.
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
	const [unsharedImage, setUnsharedImage] = useState<File | null>(null);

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
			const isShared = await shareFile({ file, title: receipt.title });
			if (!isShared) {
				setUnsharedImage(file);
			}
		} finally {
			setIsDrawing(false);
		}
	};

	return (
		<>
			{/* While the image is drawn the spinner and its label speak for it. */}
			<Button
				aria-busy={isDrawing}
				aria-label={isDrawing ? undefined : messages.bills.shareReceipt}
				className="border-foreground"
				disabled={isDrawing}
				onClick={share}
				variant="outline"
			>
				{isDrawing ? (
					<Loader2Icon aria-hidden="true" className="animate-spin" />
				) : (
					<Share2Icon aria-hidden="true" />
				)}
				{isDrawing
					? messages.bills.shareReceiptPreparing
					: messages.bills.shareReceiptShort}
			</Button>
			{unsharedImage ? (
				<ReceiptImageSheet
					file={unsharedImage}
					lang={lang}
					onClose={() => setUnsharedImage(null)}
				/>
			) : null}
		</>
	);
};

/** False when the browser can't share files or won't open its menu now. */
const shareFile = async ({
	file,
	title,
}: {
	file: File;
	title: string;
}): Promise<boolean> => {
	const canShareFile = navigator.canShare?.({ files: [file] }) ?? false;
	if (!canShareFile) {
		return false;
	}
	try {
		await navigator.share({ files: [file], title });
		return true;
	} catch (error) {
		if (!(error instanceof DOMException)) {
			throw error;
		}
		// Closing the menu is not a failure; Safari refuses when drawing took
		// too long after the tap, so the sheet takes over.
		const isClosed = error.name === "AbortError";
		const isRefused = error.name === "NotAllowedError";
		if (isClosed) {
			return true;
		}
		if (isRefused) {
			return false;
		}
		throw error;
	}
};
