/**
 * Single source of truth for the app's identity.
 *
 * Renaming the product should be a one-file change: everything user-visible
 * (titles, PWA manifest, wordmark, share text) reads from here. The only
 * allowed literals elsewhere are inside deck content.
 *
 * Internal identifiers (cookies, storage keys, env vars) are deliberately
 * brand-free so a rename never invalidates anyone's session or theme.
 */
export const locales = ["es", "en"] as const;

export type Locale = (typeof locales)[number];

type Localized = Record<Locale, string>;

export const app = {
	name: "Cotufah",
	description: {
		es: "Juegos y cuentas pa' tu parche: espía, charadas y dividir la cuenta. Sin registro, sin base de datos, directo en tu celular.",
		en: "Games and bills for your crew: spy, charades and splitting the check. No sign-up, no database, straight on your phone.",
	} satisfies Localized,
	defaultLocale: "es" satisfies Locale,
	repo: "https://github.com/MrRoiz/cotufah",
} as const;
