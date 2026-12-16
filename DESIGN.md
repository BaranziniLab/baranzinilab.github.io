# Baranzini Lab website · Design system

The content and the tabs of the original site (baranzinilab.ucsf.edu), on the UCSF colours, in the
Biorouter design language (minimal, calm, precise), set in a National Geographic-like face.

- **Stack:** Vite + React 19 + react-router 7 (`createBrowserRouter`), plain JSX, plain CSS.
- **Font:** Figtree (self-hosted, `@fontsource-variable/figtree`), the closest open-license match to
  National Geographic's proprietary Geograph. Never reference National Geographic's font files.
- **Living reference:** `/design` renders every component below with sample content
  (`/design?layout=long` and `/design?layout=content` show the PageLayout variants).

```
src/
  main.jsx, App.jsx           router (routes, legacy redirects), entry
  styles/tokens.css           every colour, size, radius, duration, shadow (the only place hexes live)
  styles/base.css             reset, document defaults, .wrap/.sr-only/.cluster/.stack utilities
  components/                 shared components, one .jsx + one .css each; import from 'components'
  components/layout/          the shell: UcsfBar, SiteHeader, MainNav, MobileNav, Footer, SkipLink, ScrollToTop
  lib/                        site.json helpers (sections), useDocumentTitle, url + text helpers
  pages/<section>/<Page>.jsx  one file per route, with its own <Page>.css beside it
  data/*.json                 content (extracted; read-only for page code)
public/images, public/files   assets referenced from the data as "/images/…", "/files/…"
scripts/qa/                   screenshot + layout checks (see QA)
```

---

## 1. Principles

1. **Calm.** White paper, flat surfaces. Nothing glows, bounces or gradients.
2. **Fills before lines.** Cards, fields, chips and secondary buttons rest on `--fill` with a
   transparent 1px border, and step to `--fill-strong` on hover. Lines are structural only: row
   separators, section rules, the header edge, table rules. The one exception is the field edge:
   text fields and selects (SearchField, Select) carry a 1px `--line-control` border (3:1 or better
   on paper and on fill), because a field's boundary must be visible (WCAG 1.4.11). **A fill never sits on a fill:** a filled
   surface (Card, EmptyState, sidebar card) sets `--control-ground: var(--paper)` (and `--control-hover`),
   and every control (secondary Button, Chip, SearchField, Select) paints `var(--control-ground, var(--fill))`,
   so controls inside a filled surface rest on paper automatically. Write new controls the same way.
3. **Rows, not cards, for anything enumerable.** Publications, news, alumni, search results,
   openings: hairline-separated rows (`RowList` + `Row`). A card is for one standalone thing.
   A box never sits inside a box.
4. **Colour is evidence.** Teal marks *where you are* (active nav underline, current-page rail,
   kicker bars, section-rule segment). `--cta` blue marks *the* primary action. Hover is neutral.
   No coloured section backgrounds, no decorative colour.
5. **Shadows only on floating things:** the nav dropdown. Nothing else casts a shadow.
6. **A headline is one colour.** The two-tone treatment (first line navy, second `--soft`) is only for two genuinely separate thoughts; never split one sentence or one subject across two colours (the owner found it read as two things). The home headline is single-tone navy.
7. **Everything reachable, everything visible when focused:** 2px cyan focus ring, keyboard dropdowns,
   skip link, 24px minimum tap targets on phones.
8. **No overlap, no overflow** at any width from 320px up. `npm run qa:layout` enforces it.

## 2. Tokens (`src/styles/tokens.css`)

Use the custom properties, never raw hex, in page CSS.

### Colour

| Token | Value | Use |
|---|---|---|
| `--navy` | `#052049` | Brand ink: UCSF bar, footer, headings, wordmark, active chip |
| `--blue` | `#0F388A` | Links (`--link`), ghost buttons |
| `--cta` / `--cta-hover` | `#006BE9` / `#0058C2` | Primary buttons only ("light blue for buttons") |
| `--cyan` | `#178CCB` | Link hover underline, focus ring (`--focus`) |
| `--teal` | `#16A0AC` | UCSF accent: rails, kicker bars, active underline. Never text on white |
| `--teal-dark` | `#14828C` | Arrows, list markers, accent on washes |
| `--teal-ink` | `#0E6E77` | Teal as small text (row eyebrows), 6.0:1 |
| `--paper` | `#FFFFFF` | Page ground |
| `--fill` / `--fill-strong` | `#F2F4F6` / `#E6E9ED` | Resting fill / hover fill |
| `--wash-blue` | `#E6EEF6` | Portrait fallback, selected tint |
| `--wash-cyan` | `#E2F4FC` | Informational note, search highlight |
| `--wash-teal` | `#E8F6F8` | "New" mark, teal-accented note |
| `--line` / `--line-2` | `#E1E5EA` / `#CBD2DA` | Hairline / table-head rule |
| `--line-control` | `#808999` | Resting edge of SearchField and Select (3.5:1 on paper, 3.2:1 on fill) |
| `--ink` | `#1D2433` | Body text (15.5:1) |
| `--ink-2` | `#3A4356` | Secondary prose, nav labels |
| `--muted` | `#4F586B` | Descriptions, captions (7.1:1) |
| `--subtle` | `#5B6477` | Meta lines, dates, placeholders (5.9:1; 5.4:1 on fill) |
| `--soft` | `#6B7486` | Second line of a two-tone headline (4.7:1) |
| `--ghost` | `#9AA3B2` | Decoration only (separators), never text |
| `--on-navy`, `--on-navy-muted`, `--on-navy-subtle` | white, 78%, 64% | Text on navy (and white text on `--cta`) |
| `--focus` / `--focus-on-navy` | `--cyan` / `#7FD3F0` | Focus ring on light grounds / on navy (UCSF bar, footer) |

All text tokens pass WCAG AA on `--paper` and `--fill`.

### Type (Figtree)

| Token | Size / line | Use |
|---|---|---|
| `--fs-xs` | 12 / 16 | Kickers (uppercase, `--tr-kicker` .2em, 700), chips sm, legal |
| `--fs-sm` | 13 / 20 | Meta, breadcrumbs, captions, UCSF bar |
| `--fs-md` | 14 / 22 | Buttons, sidebar text, row descriptions, menus |
| `--fs-body` | 16 / 26 | Page prose (default) |
| `--fs-h3` | 17 / 24 | Row titles, card titles |
| `--fs-h2` | 24 / 32 | Section titles, prose h2 |
| `--fs-title` | clamp(30px, 3.2vw, 44px) / 1.1 | Page H1 |
| `--fs-title-long` | clamp(24px, 2.4vw, 34px) / 1.18 (`--lh-title-long`) | Page H1 of a long title (`titleSize="long"`) |
| `--fs-display` | clamp(36px, 5vw, 64px) / 1.04 | Home hero headline |

Headlines: weight 600, tracking `--tr-tight` (−0.02em; display −0.03em), `text-wrap: balance`.
Weights: 400 body, 500 nav/controls, 600 headings and emphasis, 700 kickers only.
Use `font-variant-numeric: tabular-nums` (`.num`) for years, counts, page numbers.

### Space, geometry, motion

- Space: `--space-1…9` = 4, 8, 12, 16, 24, 32, 48, 64, 96. `--section-gap` = clamp(56px, 7vw, 96px).
- Measure: `.wrap` = `min(100% - 2 × --gutter, 1240px)` centred; `--gutter` = max(20px, 5vw).
  Prose measure `--measure-prose` = 72ch (`<Prose measure>`), `--measure-narrow` = 68ch for editorial
  pages (`<Prose measure="narrow">`), `--measure-title-long` = 34ch (long H1).
- Radii: `--r-inner` 4 (chips' inner, code), `--r-element` 8 (buttons, fields, menu items, row hover),
  `--r-container` 12 (cards, images, dropdown), `--r-surface` 16 (hero images), `--r-full` (circles, pills).
- Controls: `--h-control` 32, `--h-cta` 40, `--h-touch` 44.
- Motion: `--ease` cubic-bezier(0.24, 1, 0.4, 1); `--dur-fast` 125ms (hover), `--dur-menu` 175ms
  (dropdowns), `--dur-med` 300ms (panels, header edge), `--dur-slow` 525ms (reveal). Reveal = 8px rise +
  fade. No bounce. `prefers-reduced-motion` nulls every transition globally.
- Shadows: `--shadow-popover` (dropdown). Layers: `--z-sticky` 100, `--z-dropdown` 200, `--z-overlay` 300.

### Breakpoints

| Width | What changes |
|---|---|
| ≥ 1241 | Full measure 1240px; sidebar 340px |
| 1024–1240 | Sidebar 300px |
| < 1024 (`max-width: 1023px`) | Sidebar moves under the content (cards in 2 columns); section pages become a chip row under the H1 |
| < 960 (`max-width: 959px`) | Header becomes one 60px row: wordmark, search link, 44px menu button → full-height menu panel |
| ≤ 720 | UCSF bar shows logo + 3 compact links (university name is visually hidden) |
| ≤ 640 | Rows stack their aside (unless `asideInline`); thumbnails shrink to 88px; sidebar cards 1 column; `ratioSm` and `placeholderSm` apply; the current breadcrumb truncates to one line |
| ≤ 560 | Footer one column |

Write media queries with these numbers (`max-width: 1023px`, `959px`, `640px`).

## 3. The shell (already wired in `App.jsx`; pages never render it)

`Layout` = `SkipLink` → `UcsfBar` → `SiteHeader` (sticky) → `<main id="main">` → `Footer`, plus `ScrollToTop`
and `RouteAnnouncer`.

- **After a client-side navigation** (a followed link, not Back/Forward, not a query-string change):
  `ScrollToTop` scrolls to the top and moves focus to `<main>` (tabIndex −1, no ring), so the next Tab
  starts on the new page; a page that focuses a field itself (`autoFocus`) still wins. `RouteAnnouncer`
  (a visually hidden polite live region) then reads the new `document.title`, also on Back/Forward.
  Neither acts on the first page load. Pages need nothing for this beyond `PageLayout`/`useDocumentTitle`.

- **UcsfBar:** navy 40px; UCSF logo (`/images/brand/ucsf-logo.svg`, text "UCSF" fallback) +
  "University of California San Francisco"; right: UCSF Health, Search UCSF, About UCSF. No "Give".
- **SiteHeader:** row 1 = "Baranzini Lab" wordmark + `SearchField` (→ `/search?q=`); row 2 = `MainNav`
  from `site.json`. Sticky with a negative top: once scrolled only the nav row stays, gains a compact
  wordmark and a hairline.
- **MainNav:** items with children are disclosure buttons: open on hover, click, Enter/Space or ArrowDown;
  ArrowUp/Down/Home/End move inside; Escape or an outside click closes and returns focus. Active section
  = teal 3px underline; current page in a menu = teal rail.
- **MobileNav (< 960px):** full-width panel under the header: search, accordion sections (current one
  open), UCSF links. Everything stays inside the page gutter: the current section's 3px teal bar
  stands on the gutter line, over its sub-links' 1px rail, and its label steps in to line up with
  the sub-link labels. Closes on navigation, Escape, or resizing to desktop. Locks page scroll, and while
  open everything in the shell outside the header (skip link, UCSF bar, `<main>`, footer) is `inert`, so
  Tab cycles through the header row and the panel only.
- **Footer:** navy; "Baranzini Lab at UCSF" + tagline; Visit (address, verbatim from the original
  footer, including its "Box 3206, 675 Nelson Rising Lane, 215" line); Contact (phone, fax, email →
  /contact, all three values in `--on-navy-muted` like the address; links brighten and underline on
  hover); hairline; © + legal links.
- **Sections** (`lib/site.js` → `sectionForPath(pathname)`): about = /about, /news, /openings, /contact ·
  people = /people, /alumni, /lab-photos · research = /research/** · collaborators · resources =
  /resources, /publications/**. (/news belongs to About Us, as on the original site. The original's
  "News & Events" tab, which only carried UCSF-wide feeds, was removed by the owner; /news-events and
  /node/1231 redirect to /news.)

## 4. Page template: `PageLayout`

```jsx
import { PageLayout, Prose, Img } from '../../components';
import pages from '../../data/pages.json';

export default function ResearchPage() {
  const page = pages['/research'];
  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      hero={page.heroImage && <Img src={page.heroImage.src} alt={page.heroImage.alt} ratio="2/1" ratioSm="3/2" rounded="surface" eager />}
      className="research-page"
    >
      <Prose html={page.html} />
    </PageLayout>
  );
}
```

Renders: breadcrumbs, then two columns. The main column opens with kicker → H1 (+ optional muted
second line) → lead → (chip row < 1024px) → optional hero → the page's content; the sidebar starts
level with the kicker/H1 block. **That is the site's standard: the sidebar starts at the same height on
every page that has one**, whatever the title's length or what sits under it. With `sidebar={false}`
(/search) the header runs the full measure above the content. It sets `document.title`
to "<title> | Baranzini Lab". A string title wraps after slashes in the H1 and the breadcrumbs
("Immunology/Microbiology"), so pages no longer need their own `slashBreaks` for it.

- **Spacing:** the content starts 48px under the last header element (lead, chip row or hero), 32px at
  ≤ 640px, the same rhythm as the body under the header with `sidebarStart="content"`.
- **Hero:** main-column width (828px at 1440, ~570px at 1024), so use a ratio that holds up in a
  column, not a banner: `2/1` (/research), `16/9` (/collaborators), with `ratioSm="3/2"` on
  phones. A full-measure `21/8` banner belongs only to the `sidebarStart="content"` opt-out.
- **Below 1024px** the layout is one column: heading, chip row, hero, content, then the sidebar's
  remaining blocks (the section nav is replaced by the chip row), so both modes stack identically there.

| Prop | Default | Meaning |
|---|---|---|
| `title` | required | H1 (string or node) |
| `titleMuted` | – | Second line of the H1 in `--soft` (the two-tone headline) |
| `titleSize` | `'auto'` | `'auto'` = `'long'` when the title text is over 70 characters · `'default'` · `'long'` = `--fs-title-long` (24–34px) on a 34ch measure, so a 150-character publication or news title runs 3–4 lines instead of 6–7 |
| `docTitle` | `title` text | `<title>` override (`""` gives just "Baranzini Lab") |
| `kicker` | section label | Eyebrow above the H1; hidden automatically when it equals the title; `false` hides |
| `lead` | – | Intro paragraph(s), 20/30 |
| `breadcrumbs` | auto | `[{ label, to }]` to override; `false` hides. Auto: Home › Section › (section page) › Title |
| `section` | from URL | Force a section key |
| `hero` | – | Node under the title and lead, main-column width (use `<Img eager …/>`); full measure, between the header and the columns, with `sidebarStart="content"` |
| `headerAside` | – | Node right of the H1 (e.g. a `Button`) |
| `sidebar` | `true` | `true` = SectionNav + Support + Join; `false` = full width; node = custom sidebar |
| `sidebarBefore` / `sidebarAfter` | – | Extra blocks around Support/Join (e.g. `LatestNewsBlock`) |
| `sidebarOmit` | – | Default-sidebar blocks to leave out: array of `'nav'` · `'support'` · `'join'` (e.g. `['join']` on /openings, which is itself the list of positions). /contact prints no support section of its own (the old giving appeal is left out), so it keeps the sidebar's "Support Our Work" |
| `sidebarStart` | `'title'` | `'title'` starts the sidebar level with the kicker/H1, as on the original site; the H1, lead, chips and hero sit in the main column. `'content'` is an opt-out that no site page uses (`/design?layout=content` shows it): the header and hero run the full measure and the sidebar starts level with the content, so its top moves with the title's length. Don't pass `'title'`, it is the default |
| `sidebarRule` | `'auto'` | Below 1024px the stacked sidebar starts with a hairline. `'auto'` drops it (and its padding) when the main column ends with a `RowList`, whose last row already draws one; `true` keeps it, `false` always drops it |
| `subnav` | `true` | `false` hides the < 1024px chip row |
| `className` | – | Your page block name (e.g. `team-page`) |

```jsx
<PageLayout title={pub.title} titleSize="long">…</PageLayout>          // automatic above 70 characters anyway
<PageLayout title="Openings" sidebarOmit={['join']}>…</PageLayout>     // the page lists the positions itself
<PageLayout title="Lab Team" sidebarRule={false}>…</PageLayout>        // stacked sidebar without its top rule
<PageLayout title="…" sidebarStart="content">…</PageLayout>            // opt-out: full-measure header, sidebar from the content
```

Rules: one H1 per page (PageLayout's). Sections inside the main column use `SectionHeader` (h2).
Space top-level sections with `.page-section` (adds `--section-gap` between siblings). The home page
is full width: compose it from components (no PageLayout sidebar), call `useDocumentTitle('')`.

## 5. Components (`import { … } from '../../components'`)

### Kicker
NatGeo eyebrow: 12px, uppercase, .2em, 700, 4px teal bar. Write natural case.
`<Kicker>Latest news</Kicker>` · props: `as` ('p'), `bar` (true), `tone` ('default' | 'on-dark'), `id`, `className`.

### SectionHeader
Hairline rule with a 40px teal segment, a small label, optional "see all" link.
`<SectionHeader title="Publications" link={{ to: '/publications', label: 'All publications' }} />`
Props: `title`, `as` ('h2'), `id`, `variant` ('label' 12px caps | 'title' 24px), `description`, `link` ({ to | href, label }).
A `RowList` directly after it drops its own top hairline.

### Headline
`<Headline first="Exploring the genetics" second="of complex diseases." />` · props: `as` ('h1'), `size`
('display' | 'title'), `first`, `second`, `measure` (max width: a number = `ch`, or any CSS length;
e.g. `measure={24}` → 24ch, `measure="640px"`). One per page (the home hero). Inner pages use PageLayout's `titleMuted`.

### Prose
`<Prose html={record.html} />` renders HTML from the data. Props: `html`, `size` ('md' 16px | 'sm' 14px),
`measure` (`'narrow'` 68ch for editorial pages such as research articles and stories · `'default'` or
`true` 72ch · `'none'` or `false`, the default: the column's width), `as`, `className`; or children
instead of `html`. Example: `<Prose html={section.html} measure="narrow" />`.
- Sanitized with DOMPurify (no scripts/styles/handlers; `class` and `style` attributes are dropped).
  Iframes are kept only from YouTube, Vimeo, Google, UCSF, Box; they become responsive 16:9.
- Expects plain semantic HTML: `p, h2–h4, ul/ol/li, blockquote, table, figure/figcaption, img, a,
  strong/em, iframe, hr, dl`. Do not put an `h1` in data HTML (PageLayout owns it). Tables get a
  horizontal scroller; images are responsive, rounded 12px, lazy, and hidden if they fail to load.
- Links: root-relative (`/people/x`) and old absolute links (`https://baranzinilab.ucsf.edu/x`) navigate
  client-side; `/images/…` and `/files/…` get the deploy base;
  external links and the org's other Pages sites (`/pkoi/`, `/tkoi/`, `/MedCP/`,
  `/biorouter-usage-dashboard/`) open in a new tab with `rel="noopener noreferrer"`. Legacy paths
  (`/node/36`) are fine: the router redirects them.

### Button
`variant`: 'primary' (`--cta`, one per view) | 'secondary' (fill) | 'ghost' (blue text + → arrow).
`size`: 'md' 40px | 'sm' 32px. `to` / `href` make it a link (external → new tab + ↗); otherwise a
`<button type="button">`. Also `icon`, `arrow`, `block`, `disabled`, `onClick`. A secondary button
inside a Card, EmptyState or sidebar card rests on `--paper` automatically (`--control-ground`).
```jsx
<Button to="/openings">See open positions</Button>
<Button variant="secondary" href={pub.doiUrl} size="sm">DOI</Button>
<Button variant="ghost" to="/research">Learn more</Button>
```

### Card
One standalone object on `--fill`, radius 12, no border/shadow. `as`, `to`/`href` (whole card is a link,
hovers to `--fill-strong`), `tone` ('fill' | 'wash-blue' | 'wash-teal' | 'paper'), `padding` ('sm' | 'md' | 'lg').
Bare `<h2>`/`<h3>` children are 17px and bare `<p>` children 14px muted; anything with a class (a `Kicker`,
a page's own `__title`) and nested components (Prose, rows) keep their own styles, so a
`<Kicker as="h2">` inside a Card stays a kicker. Controls inside a card rest on `--paper` automatically.

### RowList + Row
```jsx
<RowList>
  {items.map((n) => (
    <Row key={n.slug} to={n.route} title={n.title} meta={`${n.dateDisplay} · By ${n.author}`}
         thumb={n.image ? { src: n.image, alt: n.imageAlt ?? '' } : undefined}>
      {n.summary}
    </Row>
  ))}
</RowList>
```
RowList: `as` ('ul' | 'ol'), `density` ('default' 24px | 'compact' 16px padding), `flush`, `label`.
Row: `title` (node; a string wraps after slashes), `to`/`href`, `titleAs` ('h3'), `eyebrow` (teal caps
label, e.g. journal), `meta` (one quiet 13px line), `children` (14px muted description), `thumb`
({ src, alt, ratio?, fit?, position? } or { name, src, position? } for people), `thumbSize` ('sm' 64 |
'md' 128 | 'lg' 200), `thumbShape` ('rect' | 'square' | 'circle' → Portrait with initials), `aside` (right
column; drops under the body on phones), `asideInline` (keep the aside at the right on phones too: for a
small trailing icon, arrow or year), `stretched` (whole row clickable; nested links in
meta/children/aside still work). Hover = a neutral fill behind the row.
`thumb.position` is the crop's object-position, for square, rect **and** circle thumbs:
```jsx
<Row to={p.route} title={p.name} meta={p.position} thumbShape="circle" thumbSize="sm"
     thumb={{ name: p.name, src: p.photo, position: p.photoPosition }} />
<Row href={link.href} title={link.label} aside={<Icon name="external" />} asideInline />
```

### Chip / ChipRow
`<ChipRow label="Filter by journal">…</ChipRow>` wraps (never overflows).
`<Chip>` props: `to`/`href` (link), `onClick` (toggle, `aria-pressed`), `active` (navy fill), `size`
('md' 32 | 'sm' 24), `count`.

### Portrait
`<Portrait src={p.photo} name={p.name} ratio="4/5" position={p.photoPosition} />` — fixed ratio, lazy,
`object-fit: cover`, initials on `--wash-blue` when there is no photo or it fails. Props: `src`, `name`,
`alt` (defaults to name; `""` if the name is printed beside it), `ratio` ('1/1'), `shape` ('rounded' |
'circle'), `size` (px; omit to fill the column), `position` ('center 25%'), `eager`.

### Img
`<Img src alt ratio="16/9" />` — lazy, fixed aspect ratio (no layout shift), removed if it fails.
Props: `src`, `alt` (required; `""` if decorative), `ratio` or `width`+`height`, `ratioSm` (narrow
ratio), `ratioSmBy` ('viewport' = window ≤ 640px, the default · 'container' = the space the image sits in
is ≤ `ratioSmAt` px), `ratioSmAt` (480 | 560 | 600 | 640 default | 720; container mode only), `fit`
('cover' | 'contain'), `position`, `rounded` (true 12 | 'surface' 16 | 'element' 8 | false; default
true, false when `natural`), `caption`, `credit`, `eager` (above the fold), `frame` (fill behind
letterboxing; default true, false when `natural`), `natural`, `maxHeight`, `blend`, `className`
(image box), `imgClassName`.
- `natural`: the file at its own size, never enlarged (`width: auto; max-width: 100%`); ignores
  `ratio`. Pass the file's `width`/`height` so its space is reserved. `maxHeight` (px number or CSS
  length) caps a tall one.
- `blend`: `mix-blend-mode: multiply`, so a white-background figure takes the colour of the plate
  behind it: the frame's `--fill`, or your own fill plate when `frame={false}`.
- `ratioSmBy="container"`: the narrow ratio follows the column/card the image is in (container query
  on a wrapper that fills the parent), not the window. Give the parent a definite width in a flex row.
```jsx
<Img src="/images/news/img-9568-0.png" alt="MS Virtual 2020 …" width={232} height={60} natural />
<Img src={fig.src} alt={fig.alt} width={fig.width} height={fig.height} blend />
<Img src={n.image} alt="" ratio="4/3" ratioSm="16/9" ratioSmBy="container" ratioSmAt={600} />
```
Root-relative `src` gets the deploy base automatically (also in Portrait, Row thumbs, Prose).

### Pagination + usePagination
```jsx
const { page, pageCount, pageItems } = usePagination(filtered, 20);   // reads ?page=
…
<Pagination page={page} pageCount={pageCount} />                      // links keep other params
```
Accessible `<nav aria-label="Pagination">`, `aria-current="page"`, Previous/Next (icon-only on phones),
ellipsis after 7 pages, scrolls `#main` into view on change. Props: `param` ('page'), `label`, `scrollTo`.

### SearchField
`<SearchField />` (header size) · `<SearchField size="lg" value={q} onChange={setQ} onSearch={run} />`.
Without `onSearch` it navigates to `/search?q=`. Props: `mode` ('search' | 'filter'), `size` ('sm' 38px |
'md' 40px | 'lg' 52px), `label` (visually hidden; `false` when a `<Field htmlFor>` labels it),
`placeholder`, `placeholderSm` (a short form of the hint used at ≤ 640px), `defaultValue`,
`value`/`onChange(value)`, `onSearch`, `autoFocus`, `id`; other props (`aria-controls`,
`aria-describedby`, …) go on the input.

**Hints fit or end in an ellipsis.** The input (and its `::placeholder`) has `text-overflow: ellipsis`,
so a hint never stops mid-word. A hint longer than about 20 characters on a `size="lg"` field also
passes `placeholderSm`, since a phone leaves the input only 190–330px:
```jsx
<SearchField size="lg" placeholder="Search people, research, publications…" placeholderSm="Search the site" />
```

**Filter mode** (in-page list filters): no form, no submit button, never navigates; typing calls
`onChange(value)`, Escape clears it (`onChange('')`), Enter calls `onSearch(q)` if given; a decorative
search icon sits at the left. Use `size="md"` so it lines up with `Select` and `Button`.
```jsx
<SearchField mode="filter" size="md" label="Filter alumni" placeholder="Filter by name, position or place"
             value={query} onChange={setQuery} aria-controls="alumni-list" />
```

### Select and Field (filter bars)
`Select` is a native `<select>` in the field style: `--fill` (or the surface's `--control-ground`) with a
1px `--line-control` edge, `--fill-strong` on hover, paper with a blue edge on focus (plus the cyan ring for keyboard focus),
chevron at the right, 40px (`size="sm"`: 32px). `onChange` receives the **value** first, like SearchField.
Props: `label` (visible label via `Field`), `value`, `defaultValue`, `onChange(value, event)`, `size`
('md' | 'sm'), `id` (auto), `hint`, `disabled`, `name`, `className` (outer element); other props
(`aria-*`, `required`) go on the `<select>`.
`Field` puts a visible 12px caps label over any control: `label`, `htmlFor` (the control's id; renders a
real `<label>`), `hint`, `as`, `className`.
```jsx
<div className="publications-page__filters">            {/* page grid decides the columns */}
  <Field label="Title or author" htmlFor="pub-q">
    <SearchField id="pub-q" mode="filter" size="md" label={false} value={text} onChange={setText} />
  </Field>
  <Select label="Journal" value={journal} onChange={(v) => setFilter('journal', v)}>
    <option value="">All journals</option>
    {journals.map((j) => <option key={j.slug} value={j.slug}>{j.name} ({j.count})</option>)}
  </Select>
  <Select label="Year" value={year} onChange={(v) => setFilter('year', v)}>…</Select>
</div>
```

### Sidebar blocks
`SectionNav` (section pages with a teal rail on the current one; auto from the URL; `section`, `title`),
`SupportBlock` (text only, no donate link), `JoinBlock` (positions from `site.sidebar.join`),
`ResearchProjectsBlock({ ctaVariant, ctaProps })` (`ctaVariant`: 'ghost' default "Learn more →" ·
'primary' the light-blue button, as on the home page · 'secondary'; solid variants are 40px unless
`ctaProps={{ size: 'sm' }}`; `ctaProps` = any extra Button props), `LatestNewsBlock({ items, title,
moreTo, moreLabel })` (items: `{ title, route|to|href|slug, date, image, imageAlt }`),
`DefaultSidebar({ before, after, omit })` (`omit`: array of 'nav' | 'support' | 'join').
Each block's heading id comes from `useId()` (`sb-join-…`), so a block can appear twice on a page.
Blocks set `--control-ground: var(--paper)` like Card. Labels wrap after slashes.
```jsx
<ResearchProjectsBlock ctaVariant="primary" />        // home: replaces pages/home/HomeResearchBlock.jsx
```

### Others
- `Breadcrumbs({ items, label })` — PageLayout makes these; use directly only outside PageLayout
  (`label` = the nav's accessible name, default "Breadcrumb"). Separators lead their crumb and the one
  at the start of a wrapped line is clipped away, so no line ends or starts with a stranded "/" (the
  separators are hidden from screen readers); labels wrap at slashes; below 640px the current crumb is
  one line with an ellipsis and its full text in `title` (pages no longer need their own truncation CSS).
- `EmptyState({ title, children, action, icon })` — "no results" box on `--fill`; a secondary Button,
  Chip or field inside rests on `--paper`.
- `Reveal({ as, delay })` — 8px rise + fade on first scroll into view. Not for above-the-fold content.
- `SmartLink({ to | href })` — one link for data hrefs: internal → router Link, files → base-prefixed `<a>`,
  external → new tab. The org's other Pages sites on our host (`/pkoi/`, `/tkoi/`, `/MedCP/`,
  `/biorouter-usage-dashboard/`) are full-page links in a new tab, never a router Link; link to them
  host-relative so they work on baranzinilab.github.io and baranzinilab.ucsf.edu alike. Use it whenever
  an href comes from JSON.
- `Icon({ name, size })` — search, chevron-*, arrow-*, external, menu, close, mail, phone, pin, file, calendar, user.
- `NotFoundPage` — render it from a detail page when the slug is unknown (`if (!item) return <NotFoundPage />`).

### Hooks and helpers (`src/lib`)
`useDocumentTitle(title)`, `useMediaQuery(query)` (true while a CSS media query matches),
`sectionForPath(pathname)`, `sectionByKey(key)`, `currentChild(section, pathname)`,
`site` (site.json), `asset(path)`, `isExternal(href)`, `toInternal(href)`, `isSiblingSite(href)` and
`siblingHref(href)` (the org's other Pages sites; `/pkoi/` takes the deploy base), `stripHtml(html)`,
`truncate(text, n)`, `initials(name)`, `fold(text)` (accent-insensitive compare), `formatDate('2026-04-27')`
→ "April 27, 2026", `titleFromSlug(slug)`, `slashBreaks(text)` (a `<wbr>` after every "/" so
"Immunology/Microbiology/Molecular Biology" wraps at slashes; returns non-strings unchanged, so it is safe
to call twice: `import { slashBreaks } from '../../lib'`). PageLayout's H1, Breadcrumbs, Row titles and the
sidebar link lists already apply it.

## 6. Writing a page

1. Replace the placeholder in `src/pages/<section>/<Page>.jsx` (keep the default export and the path).
2. Import data directly: `import people from '../../data/people.json';`. Never fetch, never edit data.
3. Wrap in `PageLayout` (except home). Pass `className="<page>-page"`.
4. Page CSS lives in `src/pages/<section>/<Page>.css`, imported by the page. Class names are BEM on the
   page block: `.team-page`, `.team-page__grid`, `.team-page__member--pi`. Use tokens only.
5. Lists of many things → `RowList`/`Row`. Grids are for portraits and photos (CSS grid with
   `repeat(auto-fill, minmax(…, 1fr))`, gaps from the space scale).
6. Detail pages: look up by `slug` from `useParams()`, render `NotFoundPage` if missing.
7. Add a new route only in `App.jsx`, with its page file, and add it to `scripts/qa/routes.json`.
8. Run the QA below at 1440, 1024, 768, 390 and look at every screenshot.

### Do
- Use `SmartLink`/`Button`/`Row` for data hrefs; `Img`/`Portrait` for every image (base path + lazy + no shift).
- Give every image real `alt` text from the data (`photoAlt`, `imageAlt`), or `""` if decorative.
- Keep text in `--ink`/`--muted`/`--subtle`; links in `--blue`.
- Let things wrap: `min-width: 0` on grid/flex children, `overflow-wrap: anywhere` for long titles/URLs.

### Don't
- Don't style or restyle the shell or shared components from page CSS (no `.row__title { … }` overrides).
  If a variant is missing, add it to the component.
- Don't use raw hex colours, new font sizes, shadows, gradients, or borders around cards.
- Don't use teal or `--cta` as decoration (no teal headings, no blue panels).
- Don't add a "Give/Donate" link. Don't download or reference National Geographic fonts.
- Don't set fixed heights on text containers or `overflow: hidden` on text without `text-overflow`.
- Don't use `position: absolute` for layout of text.
- Don't import data files from `components/` (only `site.json` and `legacy-redirects.json` are used there).

### Page pattern: Resources (`/resources`, `/resources?page=2`)
Data: `pages['/resources'].resources` = `{ featured, groups: [{ key, title, page, intro?, items }] }`; each item
`{ key, name, fullName, since, html, image: { src, alt, width, height, kind: 'logo' | 'figure' }, links }`.
- **Two pages in one route.** `?page=1` (default) = intro as the lead, the featured card (SPOKE), a
  `SectionHeader` ("Software") and the page-1 group; `?page=2` = H1 "Earlier resources" (kicker
  "Resources", crumbs Home › Resources › Earlier resources, title "Earlier resources | Baranzini Lab"), the
  group's `intro` as the lead, its rows. The page number is clamped. Both end with a whole-card link to the
  other page ("Earlier resources (PINBPA, …) →" / "← Current software (…)") and the shared `Pagination`.
- **Featured:** one `Card` (padding lg; md ≤ 640px, sm ≤ 400px so the primary label is never cut):
  kicker, h2 name, full name, the image at its own ratio (`rounded="element"`, eager), Prose, links as
  buttons (first primary with ↗, the rest secondary; sm on phones).
- **Tool rows:** hairline-separated `<li id={key}>` (the anchor; `scroll-margin-top`), grid
  `tile | name, full name, "Since 2025" (omitted when null) / Prose + links`. Links: first `secondary`,
  the rest `ghost`, all `sm`; Button adds ↗ to external ones.
- **The tile, one format for every entry on both pages:** a `--fill` rounded square, 104px (88px at
  1024–1240, 64px ≤ 640px), the same for logos (page 1) and figures (page 2). The image is contained in
  it at an equal visual area (`imageBox()`: a square image 68% of the tile; a wide one up to 78% wide, a
  tall one up to 74% high, so every tile keeps at least an 11% inset), never stretched or cropped, with
  `mix-blend-mode: darken` so a logo's off-white plate (Biorouter, MedCP) or a figure's white ground
  (PINBPA, iCTNet, DKS) takes the tile's fill.
- **The featured image** is `/images/resources/spoke-explorer.png`: the Explorer screenshot from the
  home page (`/images/home/image001.png`) cut to its network panel at full resolution, because the
  original's toolbar is clipped at the right edge ("Leg…") and has a white seam above the panel. Do not
  swap the uncut file back in.
- **Anchors:** `#spoke`, `#biorouter` … `#dks`. The page scrolls to the hash after it renders (first load
  and after the lazy chunk arrives) and, after a followed link, focuses that row (no ring). Switching
  pages without a hash scrolls `#main` into view and moves focus to it if the clicked link went away.
- **Search:** `searchIndex.js` adds one "Pages" record per tool (title = name, text = full name +
  description, meta "Resources · <group>"), linked to `/resources#<key>` or `/resources?page=2#<key>`.

## 7. QA (`scripts/qa`, Playwright with the system Chrome, or Playwright's Chromium when Chrome is missing)

Serve a build, or use the dev server:

```bash
npm run serve:qa                                    # vite build, then vite preview on 4173 (stops if the port is taken)
npm run serve:qa -- --port auto                     # the same on the first free port from 4173
npm run serve:dev                                   # dev server on the first free port from 5173 (also shows React warnings)
npm run serve:stop                                  # stop the servers serve:qa and serve:dev started from this folder
npx vite --port 5181 --strictPort --bypass-lock     # dev server on your own port, by hand
```
`scripts/qa/serve.mjs` behind these commands refuses a port another program answers on, prints
`READY <address>` once the server serves this folder's site, and records the server in `qa-output/servers/`
for `serve:stop`, which stops only those. A running preview serves each new `npm run build` without a
restart. Vite 8 allows one dev and one preview process per project unless `--bypass-lock` is passed;
serve.mjs passes it to its servers, not to its build. When several people (or agents) work at once, each
runs its own server on its own port, passes that port as `--base`, and stops only its own server. Do not
run `serve:qa` in parallel: concurrent builds overwrite the same `dist/`.

The QA scripts check a local `--base` before they start: it must answer and serve this folder's `dist/`
(the same hashed assets as `dist/index.html`), or they stop with exit code 2. A check therefore never
passes against another program on the same port or an old build. A dev server is accepted with a note;
remote bases (the live site) are not checked. `--any-server` skips the check.

Screenshots (full page, fonts and lazy images loaded, reduced motion so reveals are at rest):

```bash
npm run qa:shots -- --base http://localhost:4173 --out qa-output/shots --widths 1440,1024,768,390 --routes /,/about,/research/genetics
npm run qa:shots -- --all                                      # every route in scripts/qa/routes.json
npm run qa:shots -- --routes /about --widths 1440 --action dropdown:About\ Us   # viewport shot of an open menu
npm run qa:shots -- --routes / --widths 390 --action menu                       # mobile menu open
npm run qa:states -- --out qa-output/states                    # dropdowns, sticky header, focus, mobile menu
```
Files: `<out>/<route-slug>@<width>.png` (`/` → `home`, `/research/genetics` → `research-genetics`);
with an action `…@<width>--<action>.png`. Actions: `menu`, `dropdown:<Label>`, `hover:<Label>`,
`scroll:<px>`, `focus:<tabs>`. Options: `--height 900`, `--full`, `--no-full`.

Layout check (exit code 1 on any issue):

```bash
npm run qa:layout -- --base http://localhost:4173 --routes /,/people --widths 1440,1024,768,390
npm run qa:layout -- --all --redirects --json qa-output/layout.json
npm run qa:layout -- --routes / --widths 390 --action menu      # check the open menu too
```
Reports, per route × width: `horizontal-overflow`, `wider-than-viewport`, `overlapping-text` (unrelated
visible text boxes intersecting > 2px; text hidden under an opaque layer is ignored), `clipped-text`
(overflow hidden/clip without ellipsis or line-clamp), `clipped-placeholder` (an input's placeholder
wider than its content box with no `text-overflow: ellipsis`, checked even while the field has a
value), `broken-image`, `small-tap-target` (< 24px
without 24px clearance, widths ≤ 480; inline links in sentences exempt), `console-error`, `page-error`,
`http-error` (≥ 400), `missing-asset` (an image/font/script answered with the SPA page = file missing),
`request-failed`, and with `--redirects` the legacy redirects in `routes.json`. `--json -` prints the JSON
to stdout; `--ignore type1,type2` skips types; `--quiet` prints only the summary. Mark intentional
decorative overlaps with `data-qa-ignore` (sparingly).

Keep your own QA outputs and helper scripts (crop scripts and the like) in a folder of your own;
never overwrite another person's or agent's helper.

`scripts/qa/routes.json`: `static` (every static route), `dynamic` (2 samples per `/:slug` route),
`extra` (a 404), `redirects` (legacy path → expected target). Update it when you add routes.

## 8. Build and deploy

`npm run dev` · `npm run build` (must stay warning-free) · `npm run preview`.
`BASE_PATH=/repo-name/ npm run build` builds for a GitHub Pages project site; the router basename and
every `asset()` path follow it, and the build copies `index.html` to `404.html` so deep links work.
