import { z } from "zod";

import {
	CUSTOM_PREFIX,
	type CustomCategory,
	isCustomCategory,
} from "@/decks/categories";
import { createLocalListStore } from "@/lib/local-list-store";

/** Brand-free key: a rename must not lose anyone's decks. */
const STORAGE_KEY = "app.decks";

export const MAX_DECKS = 20;
export const MIN_WORDS = 4;
export const MAX_WORDS = 60;
export const MAX_NAME = 40;
export const MAX_WORD = 40;

/** The one word rule: storage and share links must agree on it. */
export const wordsSchema = z
	.array(z.string().trim().min(1).max(MAX_WORD))
	.min(MIN_WORDS)
	.max(MAX_WORDS);

export const customDeckSchema = z.object({
	id: z.string().min(1).max(64),
	name: z.string().trim().min(1).max(MAX_NAME),
	words: wordsSchema,
});

export type CustomDeck = z.infer<typeof customDeckSchema>;

export const customCategoryId = (id: string): CustomCategory =>
	`${CUSTOM_PREFIX}${id}`;

const deckIdFor = (category: CustomCategory): string =>
	category.slice(CUSTOM_PREFIX.length);

const store = createLocalListStore({
	key: STORAGE_KEY,
	schema: customDeckSchema,
	max: MAX_DECKS,
});

export const {
	subscribe: subscribeCustomDecks,
	getSnapshot: getCustomDecksSnapshot,
	getServerSnapshot: getCustomDecksServerSnapshot,
	save: saveCustomDeck,
	remove: removeCustomDeck,
} = store;

export const findCustomDeck = (category: string): CustomDeck | undefined => {
	if (!isCustomCategory(category)) {
		return undefined;
	}
	const id = deckIdFor(category);
	return getCustomDecksSnapshot().find((deck) => deck.id === id);
};
