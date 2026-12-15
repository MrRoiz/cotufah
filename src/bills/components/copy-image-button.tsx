import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useState } from "react";

import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { Button } from "@/ui/button";

/** How long "Copied!" stays before the button reads "Copy image" again. */
const COPIED_MS = 2000;

/**
 * Puts the image on the clipboard. Hidden where the browser can't copy
 * images, and after a refused copy: pressing and holding still works.
 */
export const CopyImageButton = ({
	file,
	lang,
}: {
	file: File;
	lang: Locale;
}) => {
	const copy = getMessages(lang).bills.receiptImage;
	const [canCopy, setCanCopy] = useState(false);
	const [isCopied, setIsCopied] = useState(false);

	useEffect(() => {
		setCanCopy(
			typeof ClipboardItem !== "undefined" &&
				typeof navigator.clipboard?.write === "function",
		);
	}, []);

	useEffect(() => {
		if (!isCopied) {
			return;
		}
		const timer = setTimeout(() => setIsCopied(false), COPIED_MS);
		return () => clearTimeout(timer);
	}, [isCopied]);

	const copyImage = async () => {
		try {
			await navigator.clipboard.write([
				new ClipboardItem({ [file.type]: file }),
			]);
			setIsCopied(true);
		} catch {
			// Clipboard refused: the image is still there to press and hold.
			setCanCopy(false);
		}
	};

	if (!canCopy) {
		return null;
	}
	return (
		<Button onClick={copyImage} size="lg" variant="sticker">
			{isCopied ? (
				<CheckIcon aria-hidden="true" />
			) : (
				<CopyIcon aria-hidden="true" />
			)}
			{isCopied ? copy.copied : copy.copy}
		</Button>
	);
};
