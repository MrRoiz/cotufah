import type { Locale } from "@/config/app";
import { DeckForm } from "@/decks/components/deck-form";
import type { CustomDeck } from "@/decks/custom-decks";
import { useDeckDraft } from "@/decks/hooks/use-deck-draft";
import { getMessages, plural } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import type { StorageWriteFailure } from "@/lib/local-list-store";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { SummaryButton } from "@/ui/summary-button";

/**
 * Writing or editing one deck: the form, plus a footer button that says what
 * saving will do ("6 words · Animals") or what is still missing.
 */
export const DeckEditor = ({
	lang,
	title,
	deck,
	onSave,
}: {
	lang: Locale;
	title: string;
	deck?: CustomDeck;
	onSave: (deck: CustomDeck) => StorageWriteFailure | null;
}) => {
	const messages = getMessages(lang);
	const draft = useDeckDraft({ locale: lang, deck, onSave });

	const summary = !draft.hasName
		? messages.decks.nameError
		: draft.missingWords > 0
			? plural(lang, draft.missingWords, messages.decks.missingWords)
			: `${plural(lang, draft.words.length, messages.decks.wordCount)} · ${draft.name.trim()}`;

	return (
		<AppShell
			footer={
				<SummaryButton
					disabled={!draft.canSave}
					label={deck ? messages.decks.saveChanges : messages.decks.save}
					onClick={draft.save}
					summary={summary}
				/>
			}
		>
			<AppPageHeader
				back={
					<BackLink
						label={messages.common.back}
						params={{ lang }}
						to="/$lang/decks"
					/>
				}
				subtitle={messages.decks.editorSubtitle}
				title={title}
			/>
			<DeckForm draft={draft} locale={lang} />
		</AppShell>
	);
};
