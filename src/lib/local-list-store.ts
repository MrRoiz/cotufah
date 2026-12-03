// Pattern: Repository — one localStorage list per key, validated with zod and
// exposed as a `useSyncExternalStore` source. Extend: call
// `createLocalListStore` with a brand-free key, a schema and a cap.
import { z } from "zod";

/** `null` when the write landed; otherwise the screen explains why not. */
export type StorageWriteFailure = "limit" | "storage";

const storage = (): Storage | null =>
	typeof window === "undefined" ? null : window.localStorage;

export const createLocalListStore = <Item extends { id: string }>({
	key,
	schema,
	max,
}: {
	key: string;
	schema: z.ZodType<Item>;
	max: number;
}) => {
	const empty: Item[] = [];
	let cached: Item[] | null = null;
	const listeners = new Set<() => void>();

	const notify = () => {
		for (const listener of listeners) {
			listener();
		}
	};

	/** Another tab wrote this key (or cleared storage): re-read on next snapshot. */
	const onStorage = (event: StorageEvent) => {
		const isOurs = event.key === key || event.key === null;
		if (!isOurs) {
			return;
		}
		cached = null;
		notify();
	};

	/**
	 * Anything malformed in storage is skipped entry by entry: one bad item must
	 * not hide the rest, and a write after a partial loss would make it permanent.
	 */
	const read = (): Item[] => {
		const store = storage();
		if (!store) {
			return [];
		}
		try {
			const raw = store.getItem(key);
			const entries = z
				.array(z.unknown())
				.safeParse(raw ? JSON.parse(raw) : []);
			if (!entries.success) {
				return [];
			}
			const items: Item[] = [];
			for (const entry of entries.data) {
				const parsed = schema.safeParse(entry);
				if (parsed.success) {
					items.push(parsed.data);
				}
				if (items.length === max) {
					break;
				}
			}
			return items;
		} catch {
			return [];
		}
	};

	const write = (items: Item[]): StorageWriteFailure | null => {
		const store = storage();
		if (!store) {
			return "storage";
		}
		try {
			store.setItem(key, JSON.stringify(items));
		} catch {
			return "storage";
		}
		// The items are already validated, so the cache is the write itself.
		cached = items;
		notify();
		return null;
	};

	/** Same-tab writes notify; other tabs arrive through the `storage` event. */
	const subscribe = (listener: () => void): (() => void) => {
		listeners.add(listener);
		if (listeners.size === 1) {
			window.addEventListener("storage", onStorage);
		}
		return () => {
			listeners.delete(listener);
			if (listeners.size === 0) {
				window.removeEventListener("storage", onStorage);
			}
		};
	};

	const getSnapshot = (): Item[] => {
		cached ??= read();
		return cached;
	};

	/** Stable empty array: the server has no storage and must not allocate one. */
	const getServerSnapshot = (): Item[] => empty;

	const save = (item: Item): StorageWriteFailure | null => {
		// Read the store, not the cache: another tab may have written since it was filled.
		const items = read();
		const exists = items.some((candidate) => candidate.id === item.id);
		// Refuse at the cap instead of silently dropping someone else's item.
		if (!exists && items.length >= max) {
			return "limit";
		}
		return write(
			exists
				? items.map((candidate) =>
						candidate.id === item.id ? item : candidate,
					)
				: [item, ...items],
		);
	};

	const remove = (id: string): StorageWriteFailure | null =>
		write(read().filter((item) => item.id !== id));

	return { subscribe, getSnapshot, getServerSnapshot, save, remove };
};
