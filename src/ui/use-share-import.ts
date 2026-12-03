import { useEffect, useState } from "react";

import type { StorageWriteFailure } from "@/lib/local-list-store";

/** The link is decoded on mount; nothing is stored until the person agrees. */
export type ShareImportStatus =
	| "loading"
	| "confirm"
	| "ok"
	| "invalid"
	| StorageWriteFailure;

/**
 * Receives something that travelled inside a share link (a deck, a bill):
 * decode it, say whether this phone already has it, store it on "add".
 */
export const useShareImport = <Item>({
	payload,
	decode,
	isSaved,
	save,
}: {
	payload: string;
	decode: (payload: string) => Promise<Item | null>;
	isSaved: (item: Item) => boolean;
	save: (item: Item) => StorageWriteFailure | null;
}) => {
	const [status, setStatus] = useState<ShareImportStatus>("loading");
	const [item, setItem] = useState<Item | null>(null);
	const [exists, setExists] = useState(false);

	// `decode` and `isSaved` are module-level functions, stable across renders.
	useEffect(() => {
		let cancelled = false;

		const run = async () => {
			const decoded = payload ? await decode(payload) : null;
			if (cancelled) {
				return;
			}
			if (!decoded) {
				setStatus("invalid");
				return;
			}
			setItem(decoded);
			setExists(isSaved(decoded));
			setStatus("confirm");
		};

		run();
		return () => {
			cancelled = true;
		};
	}, [payload, decode, isSaved]);

	const add = () => {
		if (item) {
			setStatus(save(item) ?? "ok");
		}
	};

	return { status, item, exists, add };
};
