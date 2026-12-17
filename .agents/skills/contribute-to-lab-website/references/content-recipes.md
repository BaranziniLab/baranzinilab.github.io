# Content recipes

Every page reads its content from `src/data/*.json`. Page code never holds content, so almost every request is a data edit, sometimes with a picture. Each recipe below says which files to change, the exact shape of an entry (copied from the real data), how to handle pictures, and which pages to check in Step 5.

Rules for every recipe:

- Edit the JSON in place: 2-space indentation, characters as they are (no `\u` escapes), the key order of the neighboring entries, a newline at the end. `npm run contribute:check` verifies it.
- A **slug** is the entry's address: lowercase letters and digits joined by single hyphens, made from the title or name, at most about 60 characters (cut at a word), unique in its file. "Lab retreat 2026" becomes `lab-retreat-2026`; "Jane Doe, PhD" becomes `jane-doe-phd`. The `route` is always `/<section>/<slug>`.
- Paths in the data start at the site root: `/images/news/lab-retreat-2026.jpg`, `/people/jane-doe-phd`. Never add a domain or a base path.
- Unknown values are `null` (or left out of a `fields` map). Never guess them.
- Removing or renaming a page always leaves a redirect in `src/data/legacy-redirects.json` (`"old path": "new path"`, added at the end of the object), so old links keep working. If an existing redirect points at the old path, point it at the new one too.
- `scripts/qa/routes.json` lists the routes the checks visit. When a route you remove is listed under `"dynamic"`, replace it with another live route of the same kind and add the old one under `"redirects"`.
- Find existing text with `git grep -n "a few exact words" -- src/data` (works on every system).

Check routes are given for Step 5 as a comma-separated list for `--routes`, in single quotes. Keep the quotes when you paste them: zsh, the macOS shell, reads the `?` in routes such as `/search?q=retreat` as a wildcard and stops with "no matches found". Example: `npm run qa:layout -- --base <address> --routes '/,/news,/search?q=retreat' --widths 1440,768,390`.

## News item

Files: `src/data/news.json`, plus the picture in `public/images/news/`.

Ask for: the title, the date it should carry (usually today), the text, the author's name as it should appear (or none), links to include, and the picture with its consent.

Add one object at the **top** of the list (the list is newest first; place an older story at its date):

```json
{
  "slug": "lab-retreat-2026",
  "route": "/news/lab-retreat-2026",
  "legacy": null,
  "title": "Lab retreat 2026",
  "date": "2026-12-05",
  "dateDisplay": "December 05, 2026",
  "author": null,
  "image": "/images/news/lab-retreat-2026.jpg",
  "imageAlt": "Lab members standing together on a snowy trail",
  "summary": "One or two plain sentences from the person's text.",
  "html": "<p>The full story, paragraph by paragraph.</p>\n<p>Read the <a href=\"https://doi.org/10.1093/bioinformatics/btae560\">paper</a>.</p>",
  "links": [
    {
      "label": "paper",
      "href": "https://doi.org/10.1093/bioinformatics/btae560"
    }
  ],
  "imageInBody": false
}
```

A real entry:

```json
{
  "slug": "charlotte-s-paper-embedding-on-emr-in-knowledge-networks-for",
  "route": "/news/charlotte-s-paper-embedding-on-emr-in-knowledge-networks-for",
  "legacy": "/node/1771",
  "title": "Charlotte's paper embedding on EMR in knowledge networks for early MS diagnosis was accepted to Oxford Academic!",
  "date": "2022-01-30",
  "dateDisplay": "January 30, 2022",
  "author": "Charlotte Nelson",
  "image": "/images/news/charlottepaper.jpeg",
  "imageAlt": "",
  "summary": "PhD Candidate Charlotte Nelson just submitted a paper which has been accepted and published to Oxford Academic! ...",
  "html": "<p>PhD candidate Charlotte Nelson just had a paper accepted by Oxford Academic! ...</p>\n<p>Congrats to Charlotte! You can read her paper in full here: <a href=\"https://pubmed.ncbi.nlm.nih.gov/34915552/\">https://pubmed.ncbi.nlm.nih.gov/34915552/</a></p>",
  "links": [
    {
      "label": "You can read her paper in full here",
      "href": "https://pubmed.ncbi.nlm.nih.gov/34915552/"
    }
  ],
  "imageInBody": false
}
```

Fields:

- `date` is `YYYY-MM-DD`. `dateDisplay` is the month name, a two-digit day and the year: `December 05, 2026`, `February 07, 2020`. The News page and the story page print `dateDisplay` as it is; the home page formats `date` by itself (`December 5, 2026`). That difference is expected.
- `author` is the name to print as "By <name>", or `null`.
- `summary` is plain text (no HTML) for the News list and the home page. A blank line (`\n\n`) starts a new paragraph.
- `html` is the story. Put every link of `links` inside the text too: the article page lists only links the text does not already show. With no links, `links` is `[]`.
- `image` is the story's picture, shown above the text on the article page and as the thumbnail in lists. Keep `imageInBody: false` and do not repeat the picture inside `html`. With no picture, `image` is `null` and `imageAlt` is `""`.
- `legacy` is `null` for new items.

Pictures: prepare them as in `style-guardrails.md` and save them as `public/images/news/<slug>.jpg` (photo) or `.png` (figure, screenshot). List thumbnails crop a photo to 4:3 from the center. For a figure, diagram, logo or screenshot that must stay whole, add one line to `IMAGE_CROPS` in `src/pages/news/newsUtils.js`, like the existing ones: `'/images/news/<file>': { fit: 'contain' },`.

The home page shows the four newest stories, so a new item appears there automatically.

Biorouter release news follows the "News" section of `CLAUDE.md` instead (one item that tracks the newest release, with a redirect from its old route). Leave it to the maintainers unless the person asks for exactly that.

Check: `'/,/news,/news/<slug>,/search?q=<a word from the title>'`.

## New lab member

Files: `src/data/people.json`, `scripts/publications/members.json`, and the photo in `public/images/people/`.

Ask for: the name as it should appear (with a degree if they use one, "Jane Doe, PhD"), their highest degree or whether they are a PhD student (it sets their place on the page), the position, a short bio (the member's own words), a photo, and whether to show an email or links. Confirm that the member agreed to all of it.

Add one object. The list is in page order: Sergio Baranzini first, then four groups, each by surname, A to Z: (1) members with a PhD, MD or MD/PhD; (2) PhD students; (3) members with a master's degree; (4) everyone else (no master's degree, not a PhD student). Put the new member in their group, in surname order. A real entry:

```json
{
  "slug": "yihui-sun",
  "route": "/people/yihui-sun",
  "legacy": "/people/yihui-sun",
  "name": "Yihui Sun",
  "position": "Bioinformatics Programmer",
  "department": "Neurology",
  "departmentRaw": "M_Neurology",
  "photo": "/images/people/yihui-sun.jpg",
  "photoAlt": "Yihui Headshot",
  "photoPosition": "50% 50%",
  "teaser": "Yihui is a Bioinformatics Programmer at the Baranzini laboratory, where she developed and deployed multi-omics pipelines to investigate neurological disease mechanisms.",
  "bioHtml": "<p>Yihui is a Bioinformatics Programmer at the Baranzini laboratory, where she developed and deployed multi-omics pipelines to investigate neurological disease mechanisms.</p>",
  "contact": {},
  "links": [],
  "publications": [],
  "publicationList": [],
  "sticky": false,
  "onTeamPage": true
}
```

Fields:

- `legacy` is `null` for a new member.
- `position`: use the wording already in use when it fits: "Postdoctoral Scholar", "Graduate Student", "Clinical Research Coordinator", "Associate Specialist", "Bioinformatics Programmer".
- `department` stays `"Neurology"` and `departmentRaw` `"M_Neurology"` (the page does not show them; everyone in the lab is in Neurology).
- `photoPosition` is the focus point of the square crop, `"x% y%"`: `"50% 50%"` is the center, `"50% 30%"` moves the crop up toward a face near the top.
- `photoAlt` is `""` (the name is printed beside the photo).
- `teaser` is the first sentence or two of the bio as plain text, for the Lab Team page. `bioHtml` is the whole bio as `<p>` paragraphs.
- `contact` is `{}`, or `{"email": "jane.doe@ucsf.edu"}` only if the member wants it shown.
- `links` holds `{"label": "...", "href": "..."}` entries for pages the member chose (a lab profile, Google Scholar).
- `publications` and `publicationList` stay `[]`. The maintainers link papers with the publication scripts.
- `sticky` is `false` (only the lab head is `true`); `onTeamPage` is `true`.

In `scripts/publications/members.json`, add the member's PubMed-style name (surname, then initials without periods) under `"authors"`: `"Doe J": "jane-doe-phd"`. Add an accent-free spelling as well when the name has accents, as the file does for "Sánchez-Sanz A". Put a very common surname (like "Sun Y") under `"confirm"` instead. Ask the person how the member's name appears on their papers if you are not sure.

Photo: a headshot, ideally square or portrait, at least 400 pixels wide. Prepare it as in `style-guardrails.md` and save it as `public/images/people/<slug>.jpg`.

Check: `'/people,/people/<slug>,/search?q=<surname>'`.

## Member leaves (to alumni)

Files: `src/data/people.json`, `src/data/alumni.json`, `src/data/legacy-redirects.json`, `scripts/publications/members.json`, and `scripts/qa/routes.json` if the person's page is listed there.

Ask for: the years they were in the lab ("2021-2025"), their new position, institution and city if they want them shown.

1. Remove the person's object from `people.json`.
2. Add an alumni object to `alumni.json` with the **same slug**, near the top (the list runs from the most recent years to the oldest). The shape, from a real entry:

   ```json
   {
     "slug": "sara-smith",
     "route": "/alumni/sara-smith",
     "legacy": "/node/1901",
     "name": "Sara Smith",
     "years": "2023 (Fall)",
     "position": "Bioinformatics Graduate Student",
     "location": "San Francisco",
     "rotation": null,
     "photo": null,
     "photoAlt": "",
     "html": "",
     "fields": {
       "Current Position": "Bioinformatics Graduate Student",
       "Year/s in Baranzini Lab": "2023 (Fall)",
       "Current Location": "San Francisco",
       "Institution": "University of California, San Francisco"
     },
     "links": []
   }
   ```

   For a new alumnus, `legacy` is `null`, `photo` is `null` (no alumni entry has one), and `rotation` is `null`. The top-level `years`, `position` and `location` repeat the values in `fields`; keep them the same. Leave a field out of `fields` (and `null` at the top level) when it is unknown.
3. Add `"/people/<slug>": "/alumni/<slug>"` at the end of `legacy-redirects.json`. If another redirect points to `/people/<slug>` (for example `"/node/1986": "/people/gianmarco-bellucci-md"`), point it to `/alumni/<slug>`.
4. Remove the person's names from `scripts/publications/members.json` (it lists current members only).
5. If `/people/<slug>` is under `"dynamic"` in `scripts/qa/routes.json`, replace it with another current member and add `"/people/<slug>": "/alumni/<slug>"` under `"redirects"`.
6. Leave the old headshot file and any entry for the person in `src/pages/people/peopleUtils.js` as they are, and mention them in the pull request.

Their papers stay on the site. The "Lab members" list on each publication page comes from `people.json`, so it updates by itself.

Check: `'/people,/alumni,/alumni/<slug>'` with `--redirects` added to the `qa:layout` command.

## Alumni update

File: `src/data/alumni.json`.

Find the entry by name (`git grep -n "Name" -- src/data/alumni.json`). Change the value in `fields` and the matching top-level field together:

| `fields` key | Top-level key |
| --- | --- |
| `"Current Position"` | `position` |
| `"Year/s in Baranzini Lab"` | `years` |
| `"Current Location"` | `location` |
| `"Institution"` | (none) |
| `"iPQB Rotation Program Only"` (`"True"`) | `rotation` (`"True"` or `null`) |

A new alumnus who was never listed gets the shape in "Member leaves", placed by their years.

Check: `'/alumni,/alumni/<slug>'`.

## Lab Photos picture

File: `src/data/pages.json`, key `"/lab-photos"`, list `blocks[0].images`; the picture in `public/images/pages/`.

Ask for: the photo, a short title ("Lab Hike"), an optional caption in the person's words, and consent from the people in it.

Add one object at the **top** of `images` (newest first). A real entry:

```json
{
  "src": "/images/pages/lab-hike.jpg",
  "alt": "Lab members on a mountain summit with a wide valley view behind them",
  "width": 4032,
  "height": 3024,
  "title": "Lab Hike",
  "caption": null
}
```

- `width` and `height` are the prepared file's real pixel size: `magick identify -format '%w %h\n' public/images/pages/<file>.jpg`.
- `alt` describes what the photo shows. `caption` is the person's text or `null`.
- The page shows each photo whole at its own proportions: portrait photos sit beside their caption, landscape photos run the full column. Nothing is cropped.
- File name: `public/images/pages/lab-<short-description>.jpg`.

Check: `'/lab-photos'`.

## Page text

Where the words live:

| Text on the site | File and place |
| --- | --- |
| About Us, Research and its three topic pages, Collaborators, Openings intro, Contact, Lab Photos, Resources intro | `src/data/pages.json`, key = the page's path (`"/about"`, `"/research/genetics"`...): `title`, `lead`, `html` |
| Home page: carousel slides, headline and intro | `src/data/home.json`: `slides`, `intro.headline`, `intro.html` |
| Footer (address, phone, email), menu labels, "Support Our Work", "Join Our Team", UCSF bar | `src/data/site.json` |
| A person's bio | `src/data/people.json`: `bioHtml`, and `teaser` when the first sentences change |
| A news story | `src/data/news.json`: `title`, `summary`, `html` |
| A job | `src/data/jobs.json`, and its row on Openings (see "Job opening") |
| A software tool | `src/data/pages.json`, `"/resources"` (see "Resources entry") |

- Change only the words the person asked to change. Keep the HTML structure: the research pages split into sections at each `<h2>`, and figures are `<figure><img ...><figcaption>...</figcaption></figure>`.
- The same text often appears twice (a bio's first sentence in `teaser` and `bioHtml`, a story's opening in `summary` and `html`). Change both.
- Renaming a menu item or a page title that is also a menu label changes the navigation: treat it as a layout proposal.

Home page slide, if the person wants one: `home.json` `slides` entries are `{"title", "text", "link": {"label", "href"} or null, "image": "/images/home/<file>", "imageAlt"}`. The carousel's teal progress bar adds a segment for each slide by itself.

Check: the changed page, plus the search for a changed word: `'<page>,/search?q=<a changed word>'`.

## Typo fix

1. Find it: `git grep -n "the misspelled words" -- src/data`.
2. Change only the misspelled word, in every place the same sentence appears.
3. Most of the site's text was copied word for word from the lab's original website, which the lab wants kept verbatim. A fix the person asks for is fine: say in the pull request that it changes original text at their request.

Check: the page that shows the text.

## Job opening

An opening appears in three places. Change all three together:

1. `src/data/jobs.json`: the job's own page, `/openings/<slug>`. A real entry:

   ```json
   {
     "slug": "postdoctoral-fellow-immunology-microbiology",
     "route": "/openings/postdoctoral-fellow-immunology-microbiology",
     "legacy": "/node/1311",
     "title": "Postdoctoral Fellow: Immunology/Microbiology/Molecular Biology",
     "breadcrumbs": [
       {
         "label": "Home",
         "href": "/"
       },
       {
         "label": "Postdoctoral Fellow: Immunology/Microbiology/Molecular Biology"
       }
     ],
     "teaser": "Role of gut bacteria in multiple sclerosis.",
     "html": "<h2>Job Summary</h2>\n<p>The successful applicant will work in a multidisciplinary setting with basic scientists, computational scientists and clinicians to investigate the regulatory crosstalk between T cell and B cell responses and gut bacteria.</p>\n<h3>Contact Us About a Job</h3>\n<p>Please email <a href=\"mailto:Sergio.Baranzini@ucsf.edu\">Dr. Sergio Baranzini</a> directly.</p>",
     "meta": {},
     "contactEmail": "Sergio.Baranzini@ucsf.edu"
   }
   ```

   A new job has `legacy: null`, the same two breadcrumbs with its own title, a one-line `teaser`, the description in `html` (same headings as above), `meta: {}` and the contact email the person gives.
2. `src/data/pages.json`, `"/openings"`, list `blocks[0].items`: the row on the Openings page.

   ```json
   {
     "title": "Postdoctoral Fellow: Immunology/Microbiology/Molecular Biology",
     "html": "<p>Role of gut bacteria in multiple sclerosis.</p>",
     "image": null,
     "link": {
       "label": "Postdoctoral Fellow: Immunology/Microbiology/Molecular Biology",
       "href": "/openings/postdoctoral-fellow-immunology-microbiology"
     }
   }
   ```

   A row with `"link": null` has no page of its own and shows a "Contact us" link instead.
3. `src/data/site.json`, `sidebar.join.items`: the "Join Our Team" box beside most pages, `{"label": "<title>", "href": "/openings/<slug>"}`.

Adding: put the new opening first in both lists unless the person says otherwise.

Removing (the position is filled):

1. Remove it from all three places.
2. Add `"/openings/<slug>": "/openings"` at the end of `legacy-redirects.json`, and point any redirect that targets `/openings/<slug>` (such as `"/node/1306"`) to `/openings`.
3. If `/openings/<slug>` is under `"dynamic"` in `scripts/qa/routes.json`, replace it with another opening, or remove it when no other exists, and add it under `"redirects"` with the target `/openings`.
4. If this empties the "Join Our Team" list, say so in the pull request: what the box should show then is a design question for the maintainers.

Check: `'/openings,/openings/<slug>,/about'` (the sidebar), with `--redirects` when you removed one.

## Resources entry

File: `src/data/pages.json`, `"/resources"` then `resources.groups`; the logo or figure in `public/images/resources/`.

Page 1 (`/resources`) shows SPOKE and the group with `"key": "current"` ("Software", newest first). Page 2 (`/resources?page=2`) shows `"earlier"`. A real item:

```json
{
  "key": "pkoi",
  "name": "pKOI",
  "fullName": "Proteomics Knowledge-Graph Omics Integration for Human Pathway Analysis",
  "since": "2025",
  "html": "<p>A network enrichment tool for integrating proteomic data with a human-specific heterogeneous biological knowledge graph. ...</p>",
  "image": {
    "src": "/images/resources/pkoi.png",
    "alt": "pKOI logo",
    "width": 1025,
    "height": 1072,
    "kind": "logo"
  },
  "links": [
    {
      "label": "pKOI website",
      "href": "/pkoi/"
    }
  ]
}
```

- `key` is a short lowercase id; the item's anchor is `/resources#<key>`.
- `since` is the year it started, as text, or `null`.
- `image.kind` is `"logo"` or `"figure"`. Use the project's own SVG logo when it has one; otherwise the highest-resolution PNG from its own site. `width` and `height` are the file's pixel size (for an SVG, its `viewBox` size).
- The first link shows as a button and the others as text links. External links open in a new tab by themselves.
- Add a new tool at the top of `"current"`, unless the person says otherwise.

Check: `'/resources,/resources?page=2,/search?q=<name>'`.

## Publication

Publications are never edited by hand. The scripts in `scripts/publications/` fetch the details from PubMed or Crossref and update `publications.json`, `journals.json` and `people.json` together. Read `scripts/publications/README.md` and the "Publications" section of `CLAUDE.md` first. This needs Python 3 (`python3`; Windows `py -3`).

1. Ask for the PubMed ID (PMID) or the DOI. If the person has only the title, find the PMID on https://pubmed.ncbi.nlm.nih.gov/ and confirm it with them.
2. Check that it may be listed: only published, peer-reviewed work (journal articles, reviews, commentaries, award lectures in journals, book chapters). No preprints (arXiv, bioRxiv, medRxiv, Research Square), no meeting abstracts, no errata, no patents. If it does not qualify, explain why in plain words and stop.
3. Check it is not already there: `git grep -n "<pmid>" -- src/data/publications.json`.
4. Stage it outside the repository:

   ```bash
   STAGE="${TMPDIR:-/tmp}/lab-pubs"; mkdir -p "$STAGE"
   printf 'pmid:%s\n' 41234567 > "$STAGE/ids.txt"          # or: doi:10.xxxx/yyyy
   python3 -I scripts/publications/resolve_publications.py --ids "$STAGE/ids.txt" \
       --source "Contributor request, YYYY-MM-DD" -o "$STAGE/new.json"
   ```

   Windows: `$STAGE = "$env:TEMP\lab-pubs"; New-Item -ItemType Directory -Force $STAGE | Out-Null; Set-Content "$STAGE\ids.txt" 'pmid:41234567'; py -3 -I scripts\publications\resolve_publications.py --ids "$STAGE\ids.txt" --source "Contributor request, YYYY-MM-DD" -o "$STAGE\new.json"`.

   Read every `NOTE` and `CHECK` line, and the staged entry. Fields the sources do not give stay `null`.
5. Dry run, then merge:

   ```bash
   python3 -I scripts/publications/add_publications.py "$STAGE/new.json" --dry-run
   python3 -I scripts/publications/add_publications.py "$STAGE/new.json"
   ```

   The script uses `scripts/publications/members.json` to link lab members.

Check: `'/publications,/publications/<slug>,/people/sergio-baranzini-phd'` and the pages of the lab members on the paper.

## Layout or design proposal

The site follows one design system (`DESIGN.md`). A proposal changes how something looks or is arranged within that system, never the system's look itself.

1. Ask what the person wants to improve: which page, what looks wrong or is missing, and on which screen (computer, phone).
2. Read `DESIGN.md` sections 1 (principles), 2 (tokens), 4 (page template), 5 (components) and 6 (writing a page, with the page patterns), and the page's code in `src/pages/<section>/`.
3. Compare the request with the rules before you edit. These principles in `DESIGN.md` section 1 block most requests for a new look:
   - 1, Calm: "Nothing glows, bounces or gradients."
   - 3, Rows, not cards, for anything enumerable: "A box never sits inside a box."
   - 4, Colour is evidence: "No coloured section backgrounds, no decorative colour."
   - 5: "Nothing else casts a shadow" (only the menu's dropdown does).
   - 6: "A headline is one colour."

   Values that a section fixes (a thumbnail size, an image ratio, a page pattern in section 6) are rules too. When the request conflicts with one, tell the person in plain words which rule it is, why the site has it, and what you can do instead, as in Step 3.4 of the skill. Offer the closest version that fits the system, a proposal that only describes the idea for the maintainers (no code change), or both. Get a yes before you edit.
4. Take "before" screenshots from the live site:

   ```bash
   npm run qa:shots -- --base https://baranzinilab.ucsf.edu --routes '<route>' --widths 1440,390 --out qa-output/before
   ```

5. Make the smallest change that solves it with what exists: reorder content in the data, use an existing component or prop (`Row` with `thumbSize`, `Img` with another `ratio`, a `Button` variant), or page CSS in the page's own `.css` file using tokens only.
6. Not without the maintainers: new colors, fonts, sizes, shadows or other tokens; restyling a shared component from page CSS; new components; changes to the header, menu or footer; new routes. If the request needs one of these, build the closest version that uses the existing system, or none at all, and explain the gap.
7. If the change alters a value that `DESIGN.md` documents (for example a thumbnail size in section 6), change that line of `DESIGN.md` in the same commit, so the design system and the site agree.
8. When the closest version is no code change, the proposal is still a draft pull request. Make an empty commit so there is something to open it from, and put the whole idea in the body:

   ```bash
   git commit --allow-empty -m "Proposal: <what changes>" -m "Describes the idea for the maintainers; no files change."
   ```

9. Take "after" screenshots (Step 5.6) at 1440, 1024, 768 and 390, unless nothing changed. Each one of a changed page must differ from its "before" picture.
10. Open the pull request as a draft titled "Proposal: <what changes>", with the problem, the change, the trade-off, what `DESIGN.md` lacks (if anything), and the before and after screenshots. Under "Notes for the maintainers", quote each `DESIGN.md` rule that shaped or blocked the request, with its section and number, for example: DESIGN.md 1.4, "No coloured section backgrounds, no decorative colour."

Check: the changed pages at `--widths 1440,1024,768,390`.
