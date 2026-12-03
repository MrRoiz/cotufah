import type { Locale } from "@/config/app";
import type { CustomDeck } from "@/decks/custom-decks";
import { encodeDeck } from "@/decks/share-deck";
import { getMessages, interpolate, plural } from "@/i18n";
import { ShareLinkSheet } from "@/ui/share-link-sheet";

const PREVIEW_WORDS = 3;

/**
 * The deck travels inside the URL, so the other phone needs no account: scan,
 * it lands on /decks/import, the player confirms, the words are stored locally
 * and the QR is never needed again.
 */
export const ShareDeckSheet = ({
	deck,
	locale,
	onClose,
}: {
	deck: CustomDeck;
	locale: Locale;
	onClose: () => void;
}) => {
	const messages = getMessages(locale);
	const preview = deck.words.slice(0, PREVIEW_WORDS).join(", ");

	return (
		<ShareLinkSheet
			copy={{
				kicker: messages.decks.shareKicker,
				title: deck.name,
				description: `${plural(locale, deck.words.length, messages.decks.wordCount)} · ${preview}…`,
				qrAlt: interpolate(messages.decks.shareTitle, { name: deck.name }),
				steps: messages.decks.shareSteps,
				tooLongForQr: messages.decks.shareTooBig,
				privacy: messages.decks.sharePrivacy,
			}}
			encode={encodeDeck}
			importPath="decks/import"
			item={deck}
			lang={locale}
			onClose={onClose}
		/>
	);
};
