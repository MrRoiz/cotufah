# Cotufah

![Cotufah: one phone for the whole crew. Spy and Charades party games, and Bills to split the check.](public/readme-hero.png)

**[Play at cotufah.com](https://cotufah.com)** · [Report a bug](https://github.com/MrRoiz/cotufah/issues)

Party games and a bill splitter for one phone passed hand to hand. Open the site, pick a
game or split the check, pass the phone. No sign-up, no installs, no ads. Spanish first
(written for Colombia), English supported.

## Games

- **Espía (Spy), 3+ players.** Everyone gets the same word except the spies. Talk, lie,
  vote, reveal.
- **Charadas (Charades), 2+ players.** Phone on your forehead: tilt down for a correct
  guess, tilt up to pass. Tap zones take over on phones without motion sensors.

Each game draws from a **classic deck**, thirteen **themed packs** (movies, Disney, actors,
objects, kitchen, gaming, animals, party animals, music, sports, food, places, brands) or a
**mixed** draw from all of them.

You can also write **your own decks**. They stay on your phone, and you hand one to another
phone with a QR code that carries the whole deck inside the link, so it never touches a
server.

## Cuentas (bills)

Write down who paid what and Cuentas says who pays whom, in as few transfers as possible.
An expense can have **several payers**, and anyone can be **left out** of it: they pay
nothing for it and the rest absorb their part. Someone can also **put in more** or **have a
limit**: what a limit leaves uncovered is shared by the others, an extra comes off their
parts, and each payer's card says why their part moved. When everyone has a limit, a
counter shows whether the limits cover the bill. Mark each transfer as paid. The first mark
freezes the split (names can still change) until the marks are taken back, and the last one
**settles** the bill, which is read-only until someone undoes the last payment. Pesos are
whole numbers and dollars keep their cents. A bill lives on the phone and travels to the
others the same way a deck does: inside a link or a QR code.

## Run it locally

You need Node 26 and pnpm 12. `mise.toml` and `.nvmrc` pin both: run `mise install` or
`nvm use`.

```bash
pnpm install
pnpm dev
```

Vite serves on <http://localhost:3000> and moves to the next free port if that one is taken,
so read the log.

A desktop browser gets the landing page and a QR code; the games only open on a phone-sized
screen. To play on a real phone over your network you need HTTPS, because screen wake lock
and motion sensors only work in a secure context. `localhost` counts as secure; a LAN IP
does not.

### Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Vite dev server |
| `pnpm build` | Production Worker build (`dist/`) |
| `pnpm preview` | Serve the build locally |
| `pnpm run deploy` | Build and deploy with Wrangler |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests (`vitest run`) |
| `pnpm check` | Biome format + lint (`--write` fixes) |
| `pnpm lint` / `pnpm format` | Biome lint / format only |
| `pnpm generate-routes` | Regenerate `src/routeTree.gen.ts` (usually automatic) |

### Tests

Unit tests use [Vitest](https://vitest.dev) and cover the pure logic: how a bill splits and
settles, paid marks and edits, reading typed amounts, and share links. They include the
tricky nights (circular debts, people left out, leftover pesos, the biggest bill the app
allows) plus 500 seeded random bills checked against the settling invariants.

A tested module is a folder with its tests beside it:

```
src/bills/settlement/
├─ index.ts   # the code, still imported as @/bills/settlement
└─ test.ts    # its tests
```

Run `pnpm test`; CI runs it on every push. UI flows are not covered yet (Playwright is
planned). [`AGENTS.md`](./AGENTS.md#testing) has the conventions for adding tests.

## How it's built

- [TanStack Start](https://tanstack.com/start) + React 19, Vite 8, TypeScript 7
- Tailwind CSS 4 + shadcn/ui (radix base), zod
- Cloudflare Workers, deployed with Wrangler
- Biome, Husky, semantic-release

**No database, no accounts.** Word decks are TypeScript modules that only server code
imports. A round asks a server function for a game, a locale, a category and a count, and
gets back exactly that many words, so the full lists never reach the browser:

```
src/data/** -> src/server/decks.server.ts -> getRoundWords({ game, locale, count, category }) -> useQuery
```

Game setup lives in validated search params, and words are picked when a round starts, so a
reload starts a fresh round by design. Custom decks and bills never touch the server: they
live in `localStorage` and travel by link.

**Organized by domain.** `src/games/<game>/` holds one game end to end, `src/decks/` is where
words come from, `src/bills/` is Cuentas, and `src/routes/` only maps URLs to screens. Every domain folder uses the
same `screens/`, `panels/`, `components/` and `hooks/` subfolders. [`AGENTS.md`](./AGENTS.md)
has the full tree and a task-to-file map.

## Deploy

The app builds to a Cloudflare Worker with `@cloudflare/vite-plugin` and `wrangler.jsonc`.

```bash
pnpm exec wrangler login   # once, for manual deploys
pnpm run deploy            # vite build && wrangler deploy
```

Canonical, hreflang and OG URLs need `VITE_APP_ORIGIN` (no trailing slash) when `vite build`
runs; `.env.example` documents it. Vite inlines the value at build time, and leaving it empty
omits those tags. Serve over HTTPS, or wake lock and tilt fall back to their no-sensor
behaviour.

### Releases

Commits follow Conventional Commits, and Husky runs Biome and the typecheck before each
commit. On every push, GitHub Actions runs those checks plus the unit tests; on `master`, if
they pass,
semantic-release bumps the version in `package.json`, commits
`chore(release): x.y.z [skip ci]`, tags it and deploys with `pnpm run deploy`. Nothing is
published to npm. The current version is shown in the app's Settings.

The workflow needs these repository settings:

- `CLOUDFLARE_API_TOKEN`: scoped to **Edit Cloudflare Workers** on this account
- `CLOUDFLARE_ACCOUNT_ID`
- optional variable `CLOUDFLARE_WORKER_NAME`: defaults to `cotufah` from `wrangler.jsonc`

## Contributing

Issues and pull requests are welcome. Read [`AGENTS.md`](./AGENTS.md) first: it covers the
non-negotiables (alias imports, colors only in `src/styles.css`, decks stay server-side,
phone-first layout) and the project conventions.

Product copy lives in `src/i18n/{en,es}.ts`. English is the source of truth; Spanish is
written for Colombia, never machine-translated.
