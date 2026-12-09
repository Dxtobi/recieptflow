# BillFlow — UI design record

Surface: the mobile app experience, shipped in two places — the browser app in `src/` and
the Expo app in `mobile/`. Both follow the same flow and visual language.

Mode: Operate. The visitor creates a receipt, shares it, and finds it again. No marketing
landing page: first run opens on a welcome screen, then a short optional onboarding, then
the workspace.

## Product truth

- Guest mode works immediately (5 receipts, local storage).
- An account backs up receipts, customers, products and adds analytics.
- Receipts can be previewed, printed / saved as PDF, exported as PNG, and shared.
- All of this remains unchanged; only the interface was rebuilt.

## First-run flow

1. **Welcome** — brand mark, one sentence of value, `Get started`, `How it works`, `Sign in`.
2. **Onboarding** — 3 steps (create → share → keep track), with visible progress, `Skip`,
   and a final choice: guest receipt or sign in. Completion is persisted
   (`receiptflow-onboarding:v1` in localStorage / AsyncStorage).
3. **Auth** — email + password or Google; guest is always one tap away.
4. **Workspace** — four thumb-zone tabs: Home, Create, Receipts, More. Customers,
   products, settings and analytics sit one level down in More.
5. **Guide** — a dismissible bottom sheet, replayable from Home, More and Welcome.

## Create flow

Create offers two modes, chosen with a single segmented control:

- **Quick receipt** (default): one required field — the amount. Description, customer
  name and status are optional; suggestion chips cover common cases. A live mini-preview
  shows exactly what will be saved. No customer name required.
- **Itemized**: still the full form, but progressively disclosed. Only customer, items,
  payment and the total are visible. Receipt number, dates, style and QR scan sit behind
  **More options**; saved products behind **Use a saved product**; discount, tax and
  shipping behind **Discount, tax or shipping**. Qty and price share one row; the total,
  Preview and Save stay pinned at the bottom. The layout is single-column at every
  browser width, since the app itself is a 440px column. Quick-receipt inputs carry no
  focus halo — focus shows only the caret.

More opens straight into the chosen mode. Settings asks only for a business name; contact
details and more receipt details are optional and collapsed. Both apps use the same flow.

## Visual system

| Token | Light | Dark |
| --- | --- | --- |
| Outer canvas | `#e8eaf0` | `#050507` |
| App canvas | `#f6f7f9` | `#0c0d11` |
| Surface | `#ffffff` | `#14161c` |
| Ink | `#111318` | `#f7f8fa` |
| Secondary text | `#6f7380` | `#9ca1ad` |
| Accent | `#4f46e5` | `#818cf8` |
| Accent soft | `#eef0ff` | `#1d1f38` |
| Success | `#0d9488` | `#2dd4bf` |

- Type: Inter for UI, JetBrains Mono for money and receipt numbers. Four scale steps:
  11/12 (metadata), 13/14 (body), 16–22 (section), 25–32 (display). Headings use
  tight tracking, -0.035em to -0.045em.
- Shape: 16–28px radii; the app column is capped at 440px and centred on desktop so the
  browser shows the shipping mobile target.
- Dividers: one shared component in each app (`src/components/Divider.tsx`,
  `mobile/src/components/ui.tsx`). Light gray (`#e6e8ee` light, `#262932` dark), 1px,
  80% of the container width, centred, rounded ends. No full-width dark section lines.
- App name: BillFlow. Internal identifiers (deep-link scheme, package id, storage keys,
  database name) stay `receiptflow` so existing sessions and OAuth links keep working.
- Receipt paper is always white with dark ink, including the PAID/PENDING badges, even
  when the surrounding app is in dark mode. The dark UI frames the paper; it never
  recolours it.
- Depth: soft, tinted, offset shadows; never hard block shadows.
- Spacing: 4/8pt rhythm; 16px screen gutters, 24–32px between groups, 48px tap targets.
- Motion: one authored entrance for onboarding copy and one sheet slide for the guide;
  exponential ease-out. Reduced motion is respected by the platform where available.
- Browser details: themed caret, selection, focus ring and scrollbars.

## Direction contract

THESIS: A pocket receipt tool, not a marketing site. The first viewport proves the core
action — a single, prominent `New receipt` card — rather than a hero, stats and download
pitch.

OWN-WORLD: Warm neutral canvas, indigo accent, ink headings, mono numerals, rounded
surfaces and soft tinted shadows. Recognisable with all copy removed.

STORY: A first-time user understands in three short steps that they can make a receipt,
send it, and find it later; they then land directly on a workspace with one obvious
primary action.

FIRST VIEWPORT: Welcome — brand top-left, theme toggle top-right, receipt artwork centred,
headline and value line below, `Get started` in the thumb zone, `How it works` and `Sign in`
underneath. Workspace — greeting, full-width New receipt card, two secondary shortcuts,
recent receipts, guide row, fixed 4-tab bar.

FORM: Mobile vertical stack with a bottom tab bar; on desktop the same stack is centred in
a 440px column. The guide is a bottom sheet, not a full page.

FINISH: unreviewed and undocumented is unfinished; this build was checked at 390x844,
1280x900 and in dark mode, with screenshots in `.impeccable/review/`. Re-check after any
future UI edit.
