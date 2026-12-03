import { useEffect, useState } from "react";

import type { Locale } from "@/config/app";
import { getMessages, localizedPath } from "@/i18n";
import { MAX_SHARE_URL } from "@/lib/share-link";
import { QrCode } from "@/ui/qr-code";
import { ShareActions } from "@/ui/share-actions";
import { ShareSteps } from "@/ui/share-steps";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";
import { useAbsoluteUrl } from "@/ui/use-absolute-url";

/** The words around the QR; each domain says what is being shared. */
export type ShareLinkCopy = {
	kicker: string;
	title: string;
	description: string;
	qrAlt: string;
	steps: string[];
	tooLongForQr: string;
	privacy: string;
};

/**
 * Something that travels whole inside a URL (a deck, a bill): the other
 * phone scans the QR or opens the link, lands on `importPath` and confirms.
 * Mounted only while open; closing it unmounts it.
 */
export const ShareLinkSheet = <Item,>({
	lang,
	item,
	encode,
	importPath,
	copy,
	onClose,
}: {
	lang: Locale;
	item: Item;
	/** Module-level codec, so the effect below runs once per item. */
	encode: (item: Item) => Promise<string>;
	/** Without the locale, e.g. `decks/import`. */
	importPath: string;
	copy: ShareLinkCopy;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	// Encoding is async (deflate stream), so the link lands in an effect.
	const [path, setPath] = useState("");

	useEffect(() => {
		let cancelled = false;
		encode(item).then((payload) => {
			if (!cancelled) {
				setPath(localizedPath(lang, `${importPath}?d=${payload}`));
			}
		});
		return () => {
			cancelled = true;
		};
	}, [item, encode, lang, importPath]);

	// Measured after mount: the origin is not known during SSR.
	const url = useAbsoluteUrl(path);
	const isReady = path.length > 0 && url.length > 0;
	const isTooLongForQr = isReady && url.length > MAX_SHARE_URL;

	return (
		<Sheet
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open
		>
			<SheetContent className="max-h-[90dvh] overflow-y-auto" side="bottom">
				<SheetHeader>
					<span className="font-extrabold text-muted-foreground text-xs uppercase tracking-widest">
						{copy.kicker}
					</span>
					<SheetTitle className="font-display font-extrabold text-2xl leading-none">
						{copy.title}
					</SheetTitle>
					<SheetDescription>{copy.description}</SheetDescription>
				</SheetHeader>

				<div className="flex flex-col items-center gap-5 px-4 pb-6">
					<div className="flex flex-col items-center gap-2 rounded-xl border-2 border-foreground bg-qr-paper p-4 text-accent-ink shadow-sticker">
						{!isReady ? (
							<div className="size-60" />
						) : isTooLongForQr ? (
							<p className="max-w-60 py-6 text-center text-sm">
								{copy.tooLongForQr}
							</p>
						) : (
							<QrCode alt={copy.qrAlt} className="size-60" path={path} />
						)}
					</div>

					<ShareSteps steps={copy.steps} />

					{/* A link too long for a QR still opens on the other phone. */}
					<ShareActions
						disabled={!isReady}
						messages={messages}
						title={copy.title}
						url={url}
					/>

					<p className="text-center text-muted-foreground text-sm">
						{copy.privacy}
					</p>
				</div>
			</SheetContent>
		</Sheet>
	);
};
