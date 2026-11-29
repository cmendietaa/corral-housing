# Corral

[![CI](https://github.com/cmendietaa/corral-housing/actions/workflows/ci.yml/badge.svg)](https://github.com/cmendietaa/corral-housing/actions/workflows/ci.yml)

**One board for a roommate group's housing hunt in Isla Vista and Goleta.**
Save places from any listing site, see them on one map, rank them against what matters to you, work out how to split the rent, compare two or three side by side, and give each place a status and one next step with an owner and a due date.

**Live:** https://corral-housing.vercel.app · **Try the demo (no account):** https://corral-housing.vercel.app/demo

![A walkthrough of the demo board: opening a place from its map pin, moving a card on the Status tab, then Rank and Compare](docs/screenshots/walkthrough.gif)

## Why I built it

Finding off-campus housing in Isla Vista is stressful, and I've been through it. You start months early, often before you know who you'll live with. The listings are spread across different websites and property managers, it's hard to tell which managers are good and which to avoid, and if you're new to IV you don't know where half the streets are yet. Every place you like turns into another open tab, and soon you're keeping track of all of them in your head.

Finding places isn't even the hardest part. Following through is. It's easy to save a listing, mean to ask for a tour, and put it off, but in IV the good places go fast.

Corral is the tool I wanted: one shared board where a roommate group keeps every place it finds, so you can close the tab and stop holding it all in your head. It makes your priorities clear and always shows the next step and who's taking it. The [product brief](docs/product.md) has the details.

## What it does

| | |
|---|---|
| **Quick capture** | Save a place with just a name; add the link, rent and the rest when you have them. Unknown facts show as *Unknown*, never $0. |
| **Autofill** | Paste the listing's text, add screenshots, or paste a link, and the form fills itself in for you to check. |
| **Send to Corral** | A bookmark (computer) or Shortcut (iPhone) sends the listing you're looking at straight to your board. |
| **Linked map** | Every place is a rent tag on a map of IV and Goleta, placed from its address, with bike and walk times to campus. |
| **Rank** | Set must-haves and what matters most, and places are scored out of 5 stars with the reasons beside them. |
| **Rent splitting** | See what each person actually pays: split evenly, by room, or by hand, with the total checking itself. |
| **Compare** | Rope in two or three places side by side, with the best value in each row highlighted. |
| **Follow-through** | A status for every place and one next step with an owner and a due date. |
| **Private boards** | Google sign-in, expiring invite links, and Postgres row-level security so only members see a board. |
| **Tour photos** | Add photos from a tour, stripped of location data and visible only to the group. |
| **Live and phone-ready** | Roommates' changes appear without reloading, and every view works on a phone. |
| **Motion and access** | Cards move to where they go, everything stays still for reduced motion, and axe-core finds no WCAG 2.1 AA issues. |

![The demo board: places by street on the left, a map of Isla Vista with rent tags on the right, and the selected place's card](docs/screenshots/board.png)

![Rank: must-haves and priorities on the left, places scored out of 5 stars with reasons on the right](docs/screenshots/rank.png)

<p>
  <img src="docs/screenshots/split.png" alt="Splitting $7,200 by room: one double and two singles, each person's amount beside their name" width="62%">
  <img src="docs/screenshots/phone-sheet.png" alt="The place sheet on a phone" width="30%">
</p>

![Comparing three places with the best values highlighted and unknowns marked](docs/screenshots/compare.png)

![The Status tab: a tall fence board for each stage and a Washed out shore](docs/screenshots/status.png)

## Design

Corral has its own look so any cropped screenshot is recognizable: a sunset-into-sea palette, Caprasimo and Figtree, and a small set of motifs (fence boards, the setting sun, the wave edge, the lasso, rent tags) used in place of generic UI. Motion is short and shows where things go, and stays still for reduced motion. The motifs and the rules for using them are in [docs/design.md](docs/design.md).

## Architecture

```
app/
  demo/                 Public demo board (localStorage only, never touches the database)
  boards/, boards/[id]  Private boards (server checks the session, RLS decides access)
  invite/[token]        Join a board, or a clear "washed away" page for bad links
  auth/callback|signout OAuth callback and POST-only sign-out
  api/parse-listing     Autofill from text or screenshots: OpenAI structured output, rule-based fallback, rate-limited
  api/import-link       Fill from link: reads one pasted page (skip list, robots.txt, private-address guard), then autofill
  api/import-page       Send to Corral: reads the text a person's browser sent (never fetches the site)
  api/listing-photo     Downloads one listing photo a person chose to keep (same rules as link reading)
  send/                 Where Send to Corral lands: receives the page, picks a board
  api/streetview        Street View proxy (key stays server-side, IV/Goleta area only)
components/board/       One <Board> UI shared by the demo and private boards
lib/stores/             BoardStore interface: local.ts (demo) and supabase.ts (private)
supabase/migrations/    Schema, RLS policies and the create/invite functions
supabase/tests/         rls_check.sql: owner, invited member, outsider and anon checks (boards and tour photos)
```

- **One UI, two stores.** `<Board>` takes a `BoardStore`. The demo uses localStorage and private boards use Supabase, so the demo never imports the database client and both get identical behavior.
- **Access is enforced in Postgres, not the UI.** Every table has RLS keyed on board membership. Users can't insert themselves into `board_members`; the only ways in are `create_board()` and `redeem_invite()`. Column-level grants stop members from changing their role or moving a place to another board. `supabase/tests/rls_check.sql` proves it in a rolled-back transaction with fake users.
- **Sign-in** uses Google Identity Services with `signInWithIdToken` and a hashed nonce, so Google's consent screen names this site. Sessions refresh in `proxy.ts` and are verified server-side with `getClaims()`.
- **Autofill output is untrusted.** Whether it comes from the model or the parser, every field is re-validated against the same Zod schema as the form, and the person reviews it before saving. The model is told to treat pasted text and screenshots as data, never instructions. Text and screenshots share one extraction pipeline (`lib/extract/`): the same instructions, output schema and validation.
- **Screenshots: shrink in the browser, distrust on the server.** The browser re-encodes each screenshot (long side ≤2048px, which also strips metadata) so uploads stay small; the server still checks the real file type from its first bytes, the size and the count, and passes the image to the model in memory without storing it. A screenshot request counts as 2 of the 10 hourly AI calls per IP, and the OpenAI project's budget limit is the real cost ceiling. With no model available, a screenshot gets a clear "paste the text instead" rather than an empty form.

## Tradeoffs and decisions

- **Google sign-in only.** Supabase's built-in email sender is rate-limited, so magic links could fail when someone tries it.
- **One next step per place**, stored on the listing rather than in its own table. It keeps the model simple and RLS to one check per table.
- **No scraping; one careful page read.** Fill from link fetches only the page a person pasted, when they ask. Sites whose terms forbid apps reading their listings (Zillow, Apartments.com, Craigslist, Realtor.com, Redfin, Facebook) are never fetched and fall back to paste or screenshot (`lib/link-import/sites.ts`). Listing photos are offered on the check screen, none chosen; only the ones a person picks are downloaded and saved with the group's photos, and never from the skip-list sites. Otherwise robots.txt is respected, bot checks and refusals are taken as a no, private and internal addresses are refused when the socket connects, and only facts come back for review; nothing from the page is stored.
- **Live updates reload the snapshot.** Supabase Realtime streams listing and member changes (filtered by RLS, so only members hear them); the board refetches after a 300 ms debounce instead of merging events, which is simpler and fine at a few changes a day.
- **Tour photos: index first, then upload.** A `listing_photos` row is inserted first (RLS checks membership and an 8-photo cap), the storage path is derived from it in Postgres, and the bucket's policy only accepts uploads to indexed paths, so the table and bucket can't drift and nobody can drop arbitrary files in. Photos are shrunk in the browser, which also strips GPS and other EXIF data. Signed links last an hour and the board refreshes them.
- **Commute is an estimate, not a route.** Straight-line distance to the Pardall entrance times 1.3, at walking and biking speeds. No paid directions API, and it's always shown as "about".
- **Per-person rent divides by the people living there**, not bedrooms: groups share rooms, fill extra rooms and sublet. The default assumes the whole group lives there with no empty rooms and splits evenly; doubles aren't penalized in Rank, triples a little. Splits are stored per place as JSON (`mode`, rooms, shares) validated with Zod before saving and size-checked in Postgres.
- **Rank is explainable, not a black box.** Each factor is scored 0–1 and weighted by how much it counts to you; the card shows the strongest reasons for and against, and "See the math" opens the breakdown. Unknown facts lower confidence ("~3.8") instead of counting as good or bad. Priorities are per person and kept on their device.
- **MapLibre v5 with OpenFreeMap tiles.** No API key, styled to the palette. v6's ES-module worker doesn't load through Next's bundler, so it stays pinned to v5.
- **Street View is optional and fenced in.** Photos go through a server proxy so the key never reaches the browser, only coordinates around Isla Vista and Goleta are allowed, and the key is restricted to the Street View Static API with a daily cap. Without `GOOGLE_MAPS_API_KEY`, frames show a neutral placeholder and no request is made.

## Run it locally

```bash
npm install
cp .env.example .env.local   # every variable is optional; with none set, only /demo works
npm run dev
```

| Variable | Enables |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sign-in and private boards |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google's own sign-in button (otherwise the redirect flow) |
| `OPENAI_API_KEY` (optional `OPENAI_MODEL`) | AI autofill (otherwise the rule-based reader) |
| `GOOGLE_MAPS_API_KEY` | Street View photos |

Apply the database schema to your own Supabase project with `supabase link` and then `supabase db push --remote`.

## Tests

```bash
npm run lint && npm test && npm run build                       # 208 unit tests (Vitest)
npm run test:e2e                                                # 113 Playwright runs: desktop Chrome, iPhone and Safari (WebKit)
E2E_BASE_URL=https://corral-housing.vercel.app npm run test:e2e # same, against production
supabase db query --remote -f supabase/tests/rls_check.sql     # RLS checks, rolled back
```

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Motion · Supabase (Google auth, Postgres, RLS, Realtime, Storage) · MapLibre GL + OpenFreeMap · Zod · OpenAI (structured output) · Vitest · Playwright · Vercel

## What I'd build next

- **The crew's ranking.** Rank today answers "what fits on paper". A second view would let each roommate order their own favorites (and mark a place they can't live in), combined fairly so everyone counts equally, to catch what Corral can't see: the interior, friends next door, the feel of the street. Where the facts and the crew disagree is the most useful thing to show.
- **Drag cards on Status** on desktop, alongside the one-tap "Move to…".
- **A native share extension** to replace the iPhone Shortcut for Send to Corral.

---

Not affiliated with UCSB. Demo data is fictional.
