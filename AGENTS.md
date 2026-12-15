# AGENTS.md

Instructions for AI agents working in this repo. Read this before touching code.

## What this is

**Cotufah** — phone-only party games (Espía / Charadas) and a bill splitter (Cuentas),
Spanish-first with English support. No accounts, no database: word decks are TS modules
served through typed server functions, and bills live in the phone's `localStorage`. Built on TanStack Start, React 19, Tailwind 4 and shadcn/ui.

Status: M0–M5 committed; M6 (Charadas), M7 (sound + haptics) and Cuentas are awaiting a
device test — see [Roadmap](#roadmap).

## Read these first

| File | Why |
|---|---|
| `src/config/app.ts` | Brand identity. The only place the app name appears. |
| `src/styles.css` | The entire palette, in oklch. The only file allowed to contain colors. |
| `src/providers/theme-provider.tsx` | Light/dark/system, `ScriptOnce` pre-paint script. |
| `components.json` | shadcn config (radix base, `nova` style, `@/` alias). |
| `src/config/site.ts` | Public origin for canonical/OG URLs (`VITE_APP_ORIGIN`). |
| `src/config/seo.ts` | Per-route title/description/OG, including the per-language card. Static tags (`og:type`, `og:site_name`, `twitter:card`) live in `__root.tsx`. |
| `src/games/<game>/` | One game: rules, round hook, panels and screens. |
| `vite.config.ts` | Cloudflare Workers + the manifest plugin that keeps the PWA rename-safe. |

## Commands

```bash
pnpm dev            # vite dev; falls back to :3001+ if 3000 is taken
pnpm typecheck      # tsc --noEmit
pnpm test           # vitest run (unit tests; also run in CI)
pnpm check          # biome check (format + lint + import order)
pnpm build          # vite build -> dist/ (Cloudflare Worker)
pnpm run deploy     # vite build + wrangler deploy
pnpm preview        # serve the built Worker locally
```

`pnpm check --write` fixes formatting. There are no custom build guards — the rules
below are conventions, reviewed by hand.

## Testing

Vitest runs the unit tests (`pnpm test`, config in `vitest.config.ts`, which only adds the
`@/` alias, none of the app's Vite plugins). CI runs it after Biome and the typecheck, and a
failing test blocks the release. The Husky pre-commit hook does not run it, so run it before
handing work off.

- **Tests sit next to what they test.** A module with tests is a folder: `<module>/index.ts`
  holds the code and `<module>/test.ts` its tests, so imports stay the same
  (`@/bills/settlement` → `bills/settlement/index.ts` + `bills/settlement/test.ts`). When a
  flat module (`foo.ts`) gets its first test, it becomes `foo/index.ts` + `foo/test.ts` in the
  same change. Vitest only collects files named `test.ts`.
- **Pure logic only.** Unit tests cover the domain modules: maths, rules, parsing, codecs.
  Components, hooks and browser flows wait for the Playwright suite (M8).
- **Write the case as a person would tell it.** `bills/test-bill.ts` builds a bill from names
  (`paid: { Ana: 150_000 }`, `among: ["Ana", "Beto"]`) and reads transfers back as
  `"Caro → Ana 50000"`. It validates through `billSchema`, so a fixture the app could never
  store fails loudly. Test-only helpers like it are never imported by app code.
- **Tricky cases go in as regressions.** A split, settle or parsing bug gets a named test in
  the module's `test.ts` before the fix. `bills/settlement/test.ts` also runs 500 seeded
  random bills against the invariants (balances sum to zero, doing every transfer leaves
  everyone even, at most one transfer fewer than the people who are not even); a failing
  seed replays exactly.

| Module | What its `test.ts` pins down |
|---|---|
| `bills/settlement/` | splits and leftovers, balances, greedy transfers, grouping them by payer, companions and covers, limits and extras (expected numbers from a separate reference implementation), random-bill invariants |
| `bills/split-lines/` | the lines that explain a split: limits and extras, companions, why someone's part moved, every expense's row (or «No entró»), the transfer rows and where someone stands with the paid marks |
| `bills/settle-status/` | the line under the settle button: transfers, what the limits leave short, then payments made once the split is frozen; the status line for a bill with every payment marked but still open |
| `bills/bill-edits/` | paid marks and which taps ask first, settling, undo, the freeze once a payment is marked, limits and extras, ids, companions |
| `bills/money/` | reading typed amounts (COP and USD), formatting, round trips |
| `bills/receipt/` | someone's receipt as printed text: payments or «No pagó», ≈ and ×heads in the each column, expenses they missed, signed reasons, settling left out while short |
| `bills/receipt-image/` | wrapping text to a width (spaces, words too long for a line), the picture's size: short receipts keep their width, long ones widen to 3:4 with the brand |
| `bills/share-bill/` | share-link round trips (limits and extras too), old links, QR size, rejecting broken or hostile links, dropping paid marks that match no transfer |

## Non-negotiables

1. **Colors live in `src/styles.css` only.** No hex, no `bg-red-500`, no inline styles
   for color. Use tokens (`bg-background`, `text-muted-foreground`, `bg-accent-lime`).
   The one sanctioned exception is `src/dev/**`, where showing values is the
   point.
2. **Text on an accent fill uses `text-accent-ink`**, never `text-foreground` — cream
   on lime is 1.2:1 in dark mode. Every accent pair is contrast-tested.
3. **The brand name exists once**, in `src/config/app.ts`. Never hardcode "Cotufah"
   in a component or message; a rename must stay a one-file change (config, package
   name, docs).
4. **Code is English; product copy is Spanish.** Identifiers, files, routes
   (`/games/spy/setup`), params, comments, commits: English. Product text lives in
   `src/i18n/{en,es}.ts`; only `es.ts`, `src/data/**` and `src/dev/**` may
   contain Spanish.
5. **Phone-only, mobile-first.** App surfaces are `max-w-[430px]`, `min-h-dvh`, with
   safe-area padding (`pb-safe`, `pt-safe`, `px-safe`). 48px minimum targets, 16px
   minimum input font, no hover-only affordances. Desktop gets the landing page and a
   QR — never a stretched app. The gate is `(min-width:768px) and (min-height:500px)`:
   wide *and* tall, so landscape phones pass through and touchscreen laptops don't.
   **Only `/$lang/_app/**` is gated**; the landing at `/$lang` is the desktop surface.
6. **Aliases only.** `@/...` everywhere; `biome.json` has `noRestrictedImports` set to
   reject `./`, `../`, `./**` and `../**`.
7. **No database, no auth, no backend service.** Decks are typed TS modules; the server does
   filtering, seeding and signing only.
8. **Decks never reach the client bundle.** Word lists are imported only from
   `server/*.server.ts` and delivered one round at a time through a server
   function; a component that imports a deck file is a bug.
9. **No theme library.** The provider follows the shadcn TanStack Start recipe
   (`ScriptOnce` + `localStorage`). Do not add `next-themes` or any Next-branded
   package — this is not a Next app.
10. **Never commit on your own.** Wait for an explicit "commit" from the developer. A
    finished milestone, a green build or a passing test is not permission. Leave the work in
    the tree and report what is ready.
11. **Everything is type-safe.** `strict` is on, Biome rejects explicit `any`, and
    `pnpm typecheck` must pass. No `@ts-ignore` or casts to silence a real error: validate
    the boundary with zod and narrow the type instead.

## Architecture

```
src/
├─ games/                 # the catalog, plus what both games share
│  ├─ games.ts            # catalog: slugs, gradients, icons, setup routes
│  ├─ last-round.ts       # "play again" record in localStorage (zod-validated)
│  ├─ components/{game-tile,last-round-card,decks-row,timer-bar}.tsx
│  ├─ hooks/{use-countdown,use-last-round,use-round-cues,use-wake-lock}.ts
│  ├─ screens/games-screen.tsx   # /games list
│  ├─ spy/
│  │  ├─ rules.ts         # limits, phases, player encoding
│  │  ├─ assign-spies.ts  # assignSpies
│  │  ├─ validate-player-name.ts  # one name before it joins the list
│  │  ├─ screens/{spy-setup,spy-play-screen}.tsx
│  │  ├─ panels/{deal,handoff,discuss,vote,reveal}-panel.tsx
│  │  ├─ components/{players-field,players-header,players-empty,spy-count-field,spy-round-bar,deal-progress,timer-ring}.tsx
│  │  └─ hooks/{use-spy-round,use-undoable-clear}.ts
│  └─ charades/
│     ├─ rules.ts         # durations, phases, answer type
│     ├─ duration-label.ts  # "90 seconds" / "2 minutes"
│     ├─ components/{duration-field,gesture-cards,forehead-illustration,tap-zones,tilt-hints}.tsx
│     ├─ screens/{charades-setup,charades-play-screen,charades-play-stage}.tsx
│     ├─ screens/{charades-countdown,charades-intro,charades-results}.tsx
│     └─ hooks/{use-charades-round,use-tilt,use-motion-probe}.ts
├─ decks/                 # where round words come from: server packs,
│                         # the shared picker, and the player's own decks (at /decks)
│  ├─ categories.ts       # zod-free taxonomy + search-param validator (client-safe)
│  ├─ contract.ts         # zod schemas for the word banks
│  ├─ custom-decks.ts     # localStorage store
│  ├─ share-deck.ts       # deflate + base64url share payload
│  ├─ get-round-fn.ts     # getRoundFn server function (client-safe)
│  ├─ pack-icons.ts
│  ├─ merge-words.ts      # the one add/paste rule for deck words
│  ├─ components/{category-field,custom-deck-picker,deck-card,deck-editor,deck-form,deck-list}.tsx
│  ├─ components/{deck-option,deck-picker-sheet,themed-pack-grid}.tsx
│  ├─ components/{paste-words-sheet,share-deck-sheet,word-chips}.tsx
│  ├─ hooks/{use-category-summary,use-custom-decks,use-deck-draft,use-round-words}.ts
│  └─ screens/{decks-screen,deck-editor-screen,deck-import-screen}.tsx
├─ bills/                 # Cuentas: split a bill between the crew (at /bills)
│  ├─ contract.ts         # zod bill schema + limits (the storage and share boundary)
│  ├─ money/              # currencies, formatMoney, parseAmount (+ test.ts)
│  ├─ settlement/         # balances, splitAmount, greedy settling, transfer keys (+ test.ts)
│  ├─ bill-edits/         # pure bill → bill edits: people, expenses, paid marks, undo (+ test.ts)
│  ├─ saved-bills.ts      # localStorage store (`app.bills`) + createBill
│  ├─ share-bill/         # deflate + base64url share payload (+ test.ts)
│  ├─ test-bill.ts        # test-only builder: bills written with names
│  ├─ split-lines/        # the split's lines: limits and extras, companions, why a part moved, the row breakdown (+ test.ts)
│  ├─ receipt/            # someone's breakdown as printed text, for the screen and the image (+ test.ts)
│  ├─ receipt-image/      # draws a receipt as a branded PNG: frame and size (index), its lines (blocks), canvas helpers (paint) (+ test.ts)
│  ├─ people.ts           # findPerson (name + seat), billParticipants (people + companions), leftOutNames
│  ├─ settle-status/      # where the settling stands, and the line under the settle button (+ test.ts)
│  ├─ {bill-money,format-day,split-summary,write-error}.ts
│  ├─ components/{bill-card,bill-editor,bill-not-found,bills-empty,people-field}.tsx
│  ├─ components/{person-chip,add-person-chip,person-sheet,companions-field,name-field}.tsx
│  ├─ components/{person-name-field,person-fields,companions-note,remove-person-button,lock-note}.tsx
│  ├─ components/{bill-name-field,hosts-lines}.tsx
│  ├─ components/{expense-list,expense-card,expense-sheet,payers-field,participants-field}.tsx
│  ├─ components/{adjust-fields,adjust-amount,adjust-mode-cards,budget-counter}.tsx
│  ├─ components/{payer-list,payer-card,paid-button,paid-count,reason-line}.tsx
│  ├─ components/paid-check-sheet.tsx
│  ├─ components/{balances-table,balance-row,balance-breakdown,share-table,adjust-sheet,settled-bill,share-bill-button}.tsx
│  ├─ components/{receipt-paper,share-receipt-button,receipt-image-sheet,copy-image-button,amount-chip}.tsx
│  ├─ hooks/{use-saved-bills,use-saved-bill,use-expense-draft,use-adjust-draft}.ts
│  └─ screens/{bills-screen,bill-screen,settle-screen,bill-import-screen}.tsx
├─ landing/
│  ├─ screens/landing-page.tsx
│  └─ components/{hero,phone-mockup,games,game-card,packs-strip,custom-decks,bills,how-it-works,quotes,why,footer}.tsx
├─ settings/screens/settings-screen.tsx
├─ documents/
│  ├─ screens/{about,legal,error,not-found}-page.tsx
│  └─ components/{document-page,document-section,document-list,legal-summary}.tsx
├─ ui/                    # shadcn primitives + app-wide visuals and small UI hooks
│                         # (summary-button: the two-line main action of setups and the deck editor;
│                         #  player-avatar, player-chip, card-menu, share-link-sheet,
│                         #  share-actions, share-steps, use-share-import, use-armed-confirm)
├─ providers/{query,theme}-provider.tsx
├─ layout/{app-shell,bottom-nav,phone-gate,navigation-progress}.tsx   # bottom nav: games, bills, decks, settings tabs
├─ config/{app,games,seo,site,version}.ts
├─ i18n/{en,es,index}.ts
├─ data/{spy,charades,packs}/  # server-only word banks — the client-bundle
│                         # boundary; imported only by server/decks.server.ts
├─ server/decks.server.ts      # server-only deck registry (zod-validated)
├─ lib/{sound,utils,haptic,motion-sensor,pick}.ts
├─ lib/{local-list-store,deflate,base64url,new-id,share-link}.ts  # storage + share-link plumbing for decks and bills
├─ dev/tokens-page.tsx    # dev-only styleguide body
├─ styles.css             # tokens (@theme inline) + utilities + base layer
├─ routes/                # thin adapters only: config, search, head, screen
│  ├─ __root.tsx          # document shell, <html lang>, providers
│  ├─ index.tsx           # / -> /es
│  ├─ $lang.tsx           # validates lang, renders Outlet
│  ├─ $lang/index.tsx     # landing (all devices, indexable)
│  ├─ $lang/about.tsx
│  ├─ $lang/legal.tsx
│  ├─ $lang/_app.tsx      # pathless layout: phone gate for app routes only
│  ├─ $lang/_app/games/…  # list + <game>/{setup,play}
│  ├─ $lang/_app/decks/…  # list, new, edit, import
│  ├─ $lang/_app/bills/…  # list, $billId (edit / settled), $billId/settle, import
│  ├─ $lang/_app/settings.tsx
│  └─ dev/tokens.tsx      # adapter for /dev/tokens; 404 in production
└─ router.tsx
```

Also: `public/icons/**`, `public/robots.txt`, `public/sitemap.xml`, `public/og-{es,en}.png` and the shared-link cards
`public/og-{bills,decks}-{es,en}.png`
(static assets); the PWA manifest is
generated from `app.name` by a Vite plugin — never commit a manifest with the name in it.

The rule the tree expresses: **domain folders hold the product; `routes/` is
the URL map; `data/` + `server/` are the server-only boundary.**

### Domain folders

Every domain folder — `games/`, `games/<game>/`, `decks/`, `bills/`, `landing/`, `settings/`,
`documents/` — groups its files by job, and every one of them uses the same four folder
names. Pick the folder by what the file *is*; a reader who learned one domain can find their
way around the others.

| Folder | Holds |
|---|---|
| `screens/` | the page-level components `routes/` wires; one file per screen |
| `panels/` | the blocks a multi-step screen is made of (spy's deal, vote, reveal) |
| `components/` | everything smaller that a screen, a panel or another domain renders |
| `hooks/` | `use-*.ts` state and effects — no JSX |

The domain's own modules stay at its root, because they are what the folder is about:
`games.ts` (the game catalog), `rules.ts` (fixed values, phases, validation),
`contract.ts` + `categories.ts` (the data shape and its taxonomy), `last-round.ts`,
`assign-spies.ts`, `validate-player-name.ts`, `duration-label.ts`, the deck modules
(`custom-decks.ts`, `share-deck.ts`, `merge-words.ts`, `pack-icons.ts`,
`get-round-fn.ts`) and the bill modules (`contract.ts`, `money/`, `settlement/`,
`bill-edits/`, `saved-bills.ts`, `share-bill/`). Low-level helpers shared by several domains
live below their consumers in `lib/` (`sound`, `haptic`, `motion-sensor`, `pick`, `utils`,
`local-list-store`, `deflate`, `base64url`, `new-id`, `share-link`).
`ui/` is a flat primitive library and stays flat on purpose.

**A file is named for what it exports.** One unit per file, kebab-cased from the export:
`charades-setup.tsx` holds `CharadesSetup`, `use-spy-round.ts` holds `useSpyRound`,
`assign-spies.ts` holds `assignSpies`, `haptic.ts` holds `haptic`. A module that holds a family
of related declarations is named for the concept instead (`rules.ts`, `categories.ts`,
`contract.ts`, `custom-decks.ts`), never `utils`/`helpers`/`misc`. Conventions that are not
ours to rename: a `routes/**` file is named for its URL, a `data/**` bank for its
`<game>/<locale>`, a `ui/**` file for the shadcn primitive it vendors, `i18n/index.ts` is the
barrel, `*.server.ts` marks the server boundary, and `lib/utils.ts` is the `cn` shim the
shadcn registry expects.

A domain folder never keeps a loose screen, panel or hook at its root: if it renders a screen
it goes in `screens/`, if it is a hook it goes in `hooks/`. A new area starts with the same
folders, and an empty one is deleted rather than kept around.

### Where shared code goes

A unit moves up one level when a second real consumer appears, never in advance. Promotion is
part of the change that adds that consumer: move the file and its imports, never copy it.

| Used by | Home |
|---|---|
| one game | that game's folder (`games/charades/hooks/use-tilt.ts`, `games/spy/panels/*`) |
| both games | `games/hooks/`, `games/components/`, `games/screens/` — `games/` is the domain that owns round plumbing |
| any domain, below them | `lib/` (`sound`, `haptic`, `motion-sensor`, `pick`, and the shadcn `cn` shim) |
| any screen | `ui/` |

There is no `shared/`, `common/` or `utils/` domain: a folder named for sharing has no owner, so
it silently becomes the junk drawer where half-related files go to be forgotten. A game folder
never imports from another game folder — if spy needs it, it goes to `games/`, not to
`games/charades/`. The same holds across domains: a helper two domains use lives in `lib/`.

### Where to look

| I want to… | go to |
|---|---|
| change a spy screen | `games/spy/panels/*` (`games/spy/screens/spy-play-screen.tsx` for phase flow) |
| change a charades screen | `games/charades/screens/*` |
| tweak a round's timing or limits | `games/<game>/rules.ts` |
| change round state or cues | `games/<game>/hooks/use-<game>-round.ts`, `games/hooks/use-round-cues.ts` |
| add words to a themed pack | `data/packs/{es,en}.ts` |
| add a themed pack | `data/packs/{es,en}.ts` + `decks/categories.ts` (the only pack list) + `i18n/{en,es}.ts` + `decks/pack-icons.ts`. The zod pack schema derives its keys from the taxonomy. |
| fix the deck or bill share QR | `ui/share-link-sheet.tsx` (both share sheets wrap it), `lib/share-link.ts` (size limits) |
| fix custom deck storage | `decks/custom-decks.ts` (built on `lib/local-list-store.ts`) |
| change how a bill splits or settles | `bills/settlement/` (math), `bills/bill-edits/` (rules); add the tricky case to their `test.ts` |
| change a bills screen | `bills/screens/*`, `bills/components/*` |
| add a currency | `bills/money/` (`currencies`, `defaultCurrency`, `fractionDigits`) |
| change what a URL renders | `routes/**` (each adapter imports its screen) |
| add game three | `games/<slug>/` with the four folders + `data/<slug>/{es,en}.ts` + `config/games.ts` (the slug tuple) + `games/games.ts` (entry + gradient) + `styles.css` (three `--game-<slug>-*` tokens) + `server/decks.server.ts` + i18n `games.<slug>` + two route files. The zod game enums in `decks/contract.ts` and `decks/get-round-fn.ts` derive from the tuple. |
| edit the marketing page | `landing/components/*` |
| tweak a shared visual | `ui/*` |
| change a sound or a buzz | `lib/sound.ts`, `lib/haptic.ts` |
| change OG or canonical tags | `config/seo.ts` (static tags in `routes/__root.tsx`) |

**Sound (M7):** Web Audio only, no audio assets — noise ticks in the last 10 seconds, three
beeps plus a descending tail for the end cue, a deflating glide for "pass" and a rising
arpeggio for "correct", all through one compressor so they carry in a loud room, plus
`navigator.vibrate` on Android. The AudioContext is installed once by the app shell on the first interaction. A mute toggle
persists in `localStorage` under the brand-free key `app.sound`. iOS honours the hardware
silent switch, so sound is reinforcement, never the only cue — the visual countdown stays.

Spy round state lives in `games/spy/hooks/use-spy-round.ts`: assignment (`assignSpies`) and the
word (`getRoundFn`, count 1) are created once when the round starts. `ssr: false` on the play
route is deliberate — dealing roles on the server would leak the spy through the payload and
mismatch on hydration.

**Cuentas (bills)** never touch the server either. A bill is people, expenses (several payers
with any amounts; a subset of participants who split the total equally) and "paid" marks,
stored under the brand-free key `app.bills` and validated with `bills/contract.ts`. Amounts are
integers in the currency's smallest unit (whole pesos for COP, cents for USD); the currency is
fixed per bill from the locale it was made in. A person can bring **companions** (`Oscar` pays
for `Laura`): names only, they join expenses like anyone else but never pay or appear in a
transfer, and their share lands on the host's balance. People and companions together are
capped at `MAX_PEOPLE`. An expense's leftover units go one each to some of its participants,
chosen across the whole bill so each person's fair part (with their companions) is within one
unit of its exact share (a total that splits evenly comes out even), and balances always sum
to zero. A person
can also **put in more** (an extra on top) or **have a limit**. Extras come first, per head
over the others, never below zero. Limits come last, so nobody ends below theirs: a part still
above its limit is trimmed and the rest is spread per head over the people without one, givers
included (with none, over the limited ones up to their limits; what still doesn't fit is
missing, and a short bill has no transfers). Every part
carries the reasons that moved it from the fair one (`getSplit`). Settling is
greedy (biggest debtor pays biggest creditor). A paid mark is keyed by the pair `from>to` (the
amount is worked out live; older `from>to:amount` marks drop the amount when read), and the
first one freezes the split: every edit that would move money (expenses, people, companions,
limits and extras) returns the bill unchanged until every mark is taken back (`isFrozen`);
names can still change. The first mark and any unmark from a payer's card ask in a sheet
first (`paidCheck`): the first one says it freezes the split, and taking back the only mark
says it unfreezes it. «Deshacer» on a settled bill takes the newest mark back at once. While
frozen the screens say so with a lock note: no one joins, expenses don't open and none is
added, and someone's sheet only renames. The shared counter (`getBudget`) shows on the bill
when everyone in the bill's expenses has a limit, and in the expense sheet with the expense as typed
(going over warns but still saves).
Marking the last transfer sets `settledAt`, and a short bill never
settles. Every edit saves immediately. A
bill is shared like a deck: the whole bill inside `/bills/import?d=<deflate-raw + base64url>`.

Custom decks are the one exception to the server path: they live in
`localStorage` under `app.decks`, are picked on the phone by `useRoundWords`, and are shared
as a whole deck inside a URL (`/decks/import?d=<deflate-raw + base64url>`) that the receiving phone
decodes, validates with zod and only stores after the player confirms. The JSON is deflated
before base64url so even a full 60-word deck fits a QR (~330 chars); links without the `2.`
prefix are the old plain-base64 format and still import. Nothing about them reaches the server
or the client bundle; the QR is generated from that same link.

The role card looks the same for spy and word (same surface, same border): only the ink
changes, so the phone's glow cannot give the spy away in a dark room. Every role is preceded
by a 5s hand-off (including the first player and after "Otra ronda") so whoever is holding
the phone when they tap "siguiente" never sees the next role.

"Jugar otra vez" on the games list replays the last round started on this phone. The play
screens save its setup under the brand-free key `app.lastRound` (`games/last-round.ts`), read
after mount by `useLastRound`; both setups prefill from it (spy: players and spies;
charades: the round length).

Charadas plays on a full-viewport `stage-landscape` layer (it leaves the 430px column): the
phone sits horizontally on the forehead. If the device is rotation-locked the stage is rotated
90° so the word still reads upright; flip the `rotate: 90deg` in `styles.css` if a device reads
upside down. Tilt uses `devicemotion.accelerationIncludingGravity.z` against a baseline captured
at round start, with a latch that requires returning near the baseline before the next gesture.

Data flow — no DB:

```
TS deck -> server/decks.server.ts -> getRoundWords(game, locale, count, category) -> useQuery
```

Screens are static until a round starts. The games list does **no** network work; the
round fetches exactly `count` words for that game + locale, never the whole deck and never
a deck id. Client fetches use **TanStack Query** so a screen can show its own `isPending`
state (a spinner rendered while `isPending`) instead of blocking navigation on a loader.
The router has no pending config: screens own their own loading UI. The one app-wide cue is
`layout/navigation-progress.tsx`, a thin bar mounted in `__root.tsx` that shows only when a
navigation outlasts 150ms.

Game state lives in **validated search params** (`category`, `players`, `spies`, `duration`). No seed: words (and later roles) are picked once when the round starts, so a
reload starts a fresh round — that is the intended behaviour, not a bug. Play routes are
`ssr: false` because they need sensors, timers and wake lock.

Deck data has two shapes (`decks/contract.ts`): each game owns a classic list
(`data/<game>/<locale>.ts`, `{ id, game, locale, label, items[] }`), and the themed packs
are shared by both games per locale (`data/packs/<locale>.ts`, `movies`, `disney`,
`actors`, `objects`, `kitchen`, `gaming`, `animals`, `antics`, `music`, `sports`, `food`, `places`,
`brands`).
Word banks are TS modules that `satisfies DeckInput` / `satisfies PackInput`, so a typo or a
missing pack fails `typecheck`; zod still parses them at server boot as a last guard. They
live only in `server/decks.server.ts`; the client asks for a round by `game` + `locale` +
`category` (`mixed` draws from the classic list and every pack) and gets back `count` words.

## Principles

**KISS.** The smallest thing that works, in the fewest places. One obvious code path beats
three configurable ones. If a feature needs a flag to be safe, the flag is usually the
design bug — delete the flag and pick one behaviour.

**YAGNI.** No parameters, options, tokens, abstractions or exports for a case that does not
exist yet. Unused exports, message keys and CSS tokens are debt, not preparation: delete
them. Do not build M8 while in M6 (no room/online code, no second deploy target, no theming
API until something asks for it).

**Small units.** A component should read in one screen: aim for **~120 lines max**, and split
by responsibility, not by line count alone. Route files stay thin — route config, state and
effects — with the screen they render living in its domain (e.g. `src/games/charades/*`).
Extract a hook when state logic outgrows the JSX, and a subcomponent when a block has its own
props or its own conditional. One job per file, named for the job.

**Deleting is progress.** When a milestone lands, remove what it made obsolete (scaffold
placeholders, dead copy, superseded helpers) in the same change.

## Conventions

- Tabs, double quotes, semicolons — enforced by Biome. Run `pnpm check --write`.
- **Braces are mandatory**: `useBlockStatements` rejects `if (x) return;`. No single-line ifs.
- **Arrow functions only**: `const Foo = () => {}`, never `function Foo()`. Biome's
  `useArrowFunction` only covers function *expressions* (declarations are not linted yet), so
  keep the shape by hand; route components are declared before `createFileRoute` because
  arrows are not hoisted.
- **Conditional classes go in a `cn` object**, class name to boolean:
  `cn("base", { "bg-primary": isActive, "opacity-50": !isActive })`, never a ternary or `&&`
  inside `cn`.
- Kebab-case filenames; named exports (`export const AppShell = ...`), not default exports.
- Route files export `Route = createFileRoute(...)`; components are arrow consts.
- Comments explain *why*, especially where a choice is non-obvious (e.g. the
  `system` theme branch, `accent-ink`). No narration of what the code does.
- Prefer `Sheet` (bottom sheet) over `Dialog` for overlays; `AlertDialog` only for
  destructive confirms.
- **Playful, never busy.** The UI is stickers on a table: thick borders, `shadow-sticker*`,
  display-font headings and one accent fill per block. A tilted element (a `-rotate-2`
  sticker, a hand-placed label) adds energy, but keep it to one or two per screen — never
  rotate body copy, inputs or anything tappable.
- **Too many options go in a sheet.** Chips work up to two rows; past that, show the chosen
  value in a summary row and put the full list in a bottom sheet with described cards
  (the deck picker is the reference).
- Spanish copy is written for Colombia — casual, funny, no Spain-Spanish. Never
  machine-translate deck words; slang is the product.

## i18n

- `en.ts` is the source of truth; `es.ts` is typed `Messages`, so a missing or renamed
  key fails `typecheck`. Never read `en` directly in a component.
- A route gets its copy with `const messages = getMessages(lang)`; `lang` comes from
  `Route.useParams()` on a `/$lang` route. The copy object is always `messages`, as a
  variable and as a prop (`messages={messages}`), never `m`.
- Values use `{placeholders}` and `interpolate(messages.some.key, { app: app.name })`.
- Counts go through `plural(locale, count, { one, other })` — `Intl.PluralRules`,
  never string concatenation.
- Switching language navigates to the same path in the other locale. Losing the
  cookie is deliberate: the bare domain always enters at Spanish.
- `/$lang` parses with `z`-style validation: anything that is not `es`/`en` throws
  `notFound()` (a real 404, not a redirect).

## Adding a shadcn component

**Check what is already vendored first.** `src/ui` holds the source of every primitive we use;
grep it (and `package.json`) before installing anything. If the primitive exists but the part a
screen needs is missing, extend that file instead of installing a second copy. Only install when
nothing in `src/ui` does the job, and validate the new file before using it:

```bash
pnpm dlx shadcn@latest add <component> -y < /dev/null
```

The CLI's `init` needs a TTY and will hang; it is already configured, so only `add`
is used. After adding, always check the new file:

- the CLI writes to `src/ui` (aliases in `components.json`);
- imports must be `@/lib/utils`, not `cn` (the registry leaks a `cn` package that
  must not stay in `package.json`);
- strip `"use client"` directives (not a Next app);
- the registry may add `cn`/`next-themes` back to `package.json` — remove them;
- keep only what the screens use: unused exports, variants nobody selects and props fixed at
  one value are dead code. `DropdownMenu` and `Card` were trimmed this way; add the
  prop back when a second real caller needs it.

Some primitives are vendored for the styleguide only (`Dialog`, `Tabs`, `Skeleton`,
`Separator`, `Card` and `Badge`); prefer composing the ones a screen already uses over adding another.
When a screen would otherwise hand-roll a control that the registry ships, say which component
you would add and why before installing it.

Then `pnpm check --write && pnpm typecheck`.

## Verification before handing anything off

1. `pnpm typecheck && pnpm check && pnpm test` — clean.
2. `pnpm build` — succeeds; confirm the styleguide still 404s in production.
3. Smoke the built Worker: `pnpm build && pnpm preview`.
4. Check SSR HTML: real content (not an empty shell), `<html lang>` matches the URL,
   title/description localized, `theme-color` resolves from the token.
5. Check the locale entry: `/` always 307s to `/es`, whatever the headers or
   cookies; `/en` still renders the English landing.

Known noise: Rolldown prints `MODULE_LEVEL_DIRECTIVE` warnings for `"use client"` in
`lucide-react`. Pre-existing and harmless.

## Gotchas

- **Port 3000 is often taken by another app.** Vite moves to 3001; read the log instead
  of assuming.
- `src/routeTree.gen.ts` is generated by dev/build — don't hand-edit it.
- Hydration mismatches come from anything computed at render time (`matchMedia`,
  `document`, `localStorage`). Read browser APIs in effects; the theme class is applied
  by `ScriptOnce` before paint, deliberately.
- `--force-dark-mode` in headless Chromium fakes dark mode; it does **not** prove our
  tokens. Set `localStorage['app.theme']` instead.
- The dev styleguide ships as a lazy chunk in production (404s at runtime). It will be
  removed in M8.
- **Restart the built server after every `pnpm build`.** The running process keeps the
  old asset manifest, so the HTML points at hashed files that no longer exist: every
  script 404s, nothing hydrates, and components look broken (empty QR, dead buttons)
  when the bug is the harness.
- Canonical/hreflang/OG URLs only appear when `VITE_APP_ORIGIN` is set at build time.
  Empty is correct for dev; set it for the deploy.
- Headless screenshots with `captureBeyondViewport` show page content *below* the fixed
  gate overlay. That is a capture artifact, not a layout bug.
- `pointer: fine` cannot be tested headlessly (it reports `none`) and is unreliable on
  touchscreen laptops — that is why the gate keys off viewport size instead.

## Roadmap

| # | Milestone | State |
|---|---|---|
| M0 | Scaffold (TanStack Start, biome, nitro, tailwind) | committed |
| M1 | Tokens, light/dark, shadcn foundation, styleguide | committed |
| M2 | i18n (`/$lang`), home, games list, settings, phone QR gate | committed |
| M3 | Landing at `/$lang`, gate moved to `_app`, SEO, manifest, icons, robots | committed |
| M4 | Deck contract, ES/EN banks, shuffling, `getRoundWords` | committed |
| M5 | Spy end-to-end: setup, hold-to-reveal deal, timer, vote, reveal, another round | committed |
| M6 | Charadas: setup, countdown, tilt correct/pass, tap fallback, results | awaiting test |
| M7 | Timer sound + haptics (Web Audio, mute toggle) | awaiting test |
| — | Cuentas: bills tab, expenses with several payers and left-out people, settle, read-only when settled, share by QR | awaiting test |
| M8 | Streamed home, a11y, bilingual Playwright, screenshots, deploy notes | |

Each milestone ends with the verification list above, then a handoff asking the user to
test — do not roll into the next milestone unprompted.
