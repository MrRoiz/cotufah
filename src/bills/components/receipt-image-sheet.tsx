import { DownloadIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { CopyImageButton } from "@/bills/components/copy-image-button";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { Button } from "@/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";

/**
 * The receipt image for browsers that can't hand a file to the share menu
 * (Firefox): one tap copies it for the chat, pressing and holding it opens the
 * browser's own menu, and desktops get a download button.
 */
export const ReceiptImageSheet = ({
	file,
	lang,
	onClose,
}: {
	file: File;
	lang: Locale;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	const copy = messages.bills.receiptImage;
	const url = useObjectUrl(file);

	return (
		<Sheet onOpenChange={(open) => (open ? undefined : onClose())} open>
			<SheetContent className="max-h-[92dvh] overflow-y-auto" side="bottom">
				<SheetHeader className="gap-2 px-5">
					<SheetTitle className="font-display font-extrabold text-2xl leading-none">
						{copy.title}
					</SheetTitle>
					<SheetDescription className="text-base text-foreground">
						{copy.hint}
					</SheetDescription>
				</SheetHeader>
				<div className="flex flex-col items-center gap-3 px-5 pb-safe">
					{url ? (
						<img
							alt={file.name}
							className="max-h-[55dvh] w-auto rounded-xl border-2 border-foreground"
							src={url}
						/>
					) : null}
					<div className="grid w-full auto-cols-fr grid-flow-col gap-2.5">
						<CopyImageButton file={file} lang={lang} />
						<Button
							className="border-foreground"
							onClick={() => download({ file, url })}
							size="lg"
							variant="outline"
						>
							<DownloadIcon aria-hidden="true" />
							{copy.download}
						</Button>
					</div>
				</div>
			</SheetContent>
		</Sheet>
	);
};

/** A URL for the file while the sheet shows it, released when it closes. */
const useObjectUrl = (file: File) => {
	const [url, setUrl] = useState<string | null>(null);
	useEffect(() => {
		const created = URL.createObjectURL(file);
		setUrl(created);
		return () => URL.revokeObjectURL(created);
	}, [file]);
	return url;
};

const download = ({ file, url }: { file: File; url: string | null }) => {
	if (!url) {
		return;
	}
	const link = document.createElement("a");
	link.href = url;
	link.download = file.name;
	link.click();
};
