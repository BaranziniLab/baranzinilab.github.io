# Style guardrails

The site has one look, and contributions keep it. `DESIGN.md` (the design system) and `CLAUDE.md` (the content rules) are the authority; this page distills what a contribution needs from them. When in doubt, do what an existing page already does, and ask the maintainers in the pull request instead of inventing something.

## Content

- Keep the person's words. Do not polish, shorten or extend their text unless they ask, and then show them the result first.
- Text from the lab's original website is kept verbatim. Change it only when the person asks for that change, and note it in the pull request.
- Never invent content: no made-up facts, dates, titles, degrees, quotes, links or publication details. Layout labels the site already uses ("Read full bio", "All news") are fine.
- No "Give to UCSF" or donation links anywhere.
- The product is spelled "Biorouter" in all visible text, never "BioRouter". Links keep the casing their target uses.
- The lab's news lives under About Us > News (`/news`). There is no "News & Events" tab.
- People pages show no department tag (everyone in the lab is in Neurology).
- The Lab Team page lists people in the order of `src/data/people.json`: Sergio Baranzini first, then members with a PhD, MD or MD/PhD, then PhD students, then members with a master's degree, then everyone else; by surname, A to Z, within each group.
- The About page's photo is a hover or tap reveal from the mate to the team to the whole group (`/images/pages/baranzini-lab-mate.jpg`, `baranzini-lab-mate-team.jpg`, `baranzini-lab-group-2026.jpg`, all 3:2). A new group photo replaces the last one at 3:2 with everyone in the frame; ask a maintainer before changing the reveal. The older group photos (`baranzini-lab-group.jpg`, `about-us-1-0.jpg`) stay retired.
- The home page's lab diagram is an SVG component (`src/pages/home/LabNetworkDiagram.jsx`), not an image. Do not replace it with a picture.
- Publications are peer-reviewed, published work only, and they are added with the scripts in `scripts/publications/`, never by hand.
- Link text says where the link goes ("Read the paper", "Release notes"), never "click here". Do not add emoji, exclamation marks or decoration the person did not write.

## Design

Most contributions are data edits, so the existing pages apply the design by themselves. When a change touches code or CSS:

- **Tokens only.** Colors, font sizes, spacing, radii and durations come from `src/styles/tokens.css` as `var(--...)`. No raw hex or `rgb()` values, no new pixel font sizes, no new tokens.
- **No new look.** No new colors, fonts, shadows, gradients, or borders around cards. Figtree is the only typeface. Only the navigation dropdown casts a shadow.
- **Color is evidence.** Teal marks where you are (the active menu item, the current page, kicker bars). The `--cta` blue is for the one primary button in a view. No teal headings, no blue panels, no colored section backgrounds.
- **A headline is one color.** The two-tone headline (navy, then `--soft`) is only for two separate thoughts, never one sentence split in two.
- **Rows, not cards, for lists.** Anything with several entries (news, publications, alumni, openings) is a hairline-separated list (`RowList` and `Row`). A card is for one standalone thing. A box never sits inside a box, and a fill never sits on a fill.
- **Square, not round.** Icon buttons, markers and avatar thumbnails are rounded squares (the radius tokens), never circles. List bullets are small rounded squares in the UCSF teal, never round dots.
- **The home carousel's teal block is a progress indicator:** one segment per slide, moving with the current slide.
- **Use the shared components** (`PageLayout`, `Prose`, `Img`, `Portrait`, `RowList`, `Row`, `Button`, `Card`, `Chip`, `SectionHeader`) as `DESIGN.md` section 5 describes. Never restyle a shared component or the shell (header, menu, footer) from page CSS. A missing variant is a decision for the maintainers: make the change a draft proposal.
- **Page CSS** lives in the page's own `.css` file, with BEM class names on the page block (`.news-page__list`). Media queries use the site's breakpoints only: `max-width: 1023px`, `959px`, `640px`.
- **Nothing overlaps or overflows** at any width from 320px up. `npm run qa:layout` checks it.
- **Accessible by default:** one H1 per page (`PageLayout` makes it, so data HTML starts at `<h2>`), headings in order, real alt text, link text that makes sense on its own.

## Pictures

### Rules

- **Use the highest-resolution original:** the file from the camera or phone, the figure from the publisher's site, the logo from the organization's own site. Never a screenshot of a photo, a thumbnail, or a copy sent through a chat app. If only a small or blurry copy exists, ask for a better one, and say so in the pull request if there is none.
- **Never upscale.** A small original stays at its size.
- **Logos and diagrams:** SVG when the source has one.
- **Photos:** JPEG at quality 85, at most 2400 pixels wide. **Figures and screenshots with text:** PNG, at most 2400 pixels wide.
- **Remove location data and turn the picture upright.** Phone photos record where they were taken. The command below does both.
- **Alt text** says what the picture shows, in a short sentence ("Lab members on a mountain summit with a wide valley view behind them"). Write it from what you see in the picture, not from the story's text. Do not start with "Image of" or "Photo of". A purely decorative picture has `""`.
- **Picture and text agree.** If the picture plainly does not match the text (the story is about a hike and the photo shows people indoors), ask the person whether it is the right file before you use it.
- **Consent:** the person confirms they may publish the picture (they took it, or its owner agreed; a publisher's figure needs a license that allows reuse, such as CC BY) and that the people in it agreed to appear on the website.
- **File names:** lowercase words joined by hyphens, no spaces: `lab-retreat-2026.jpg`. The live site treats names as case-sensitive.
- Do not replace or delete existing pictures unless the request is exactly that.

Where pictures go:

| Picture | Folder | In the data as |
| --- | --- | --- |
| News story | `public/images/news/` | `/images/news/<file>` |
| Lab member headshot | `public/images/people/` (named `<slug>.jpg`) | `/images/people/<slug>.jpg` |
| Lab Photos, About, Research and other pages | `public/images/pages/` | `/images/pages/<file>` |
| Resources logos and figures | `public/images/resources/` | `/images/resources/<file>` |
| Home page carousel | `public/images/home/` | `/images/home/<file>` |

### Prepare a picture

Install ImageMagick first if the check shows it missing (setup script with `--with-images`, Windows `-WithImages`; or `brew install imagemagick`, `winget install --id ImageMagick.ImageMagick -e --source winget`, `sudo apt-get install -y imagemagick`, `sudo dnf install -y ImageMagick`).

A photo, on macOS, Windows (PowerShell) and Linux with ImageMagick 7:

```bash
magick "<path to the original>" -auto-orient +profile '!icc,*' -resize '2400x>' -quality 85 public/images/news/lab-retreat-2026.jpg
```

- `-auto-orient` turns the picture upright.
- `+profile '!icc,*'` removes the location and camera data, and keeps the color profile.
- `-resize '2400x>'` makes it 2400 pixels wide only when it is wider.
- `-quality 85` sets the JPEG quality.
- Keep the single quotes: they stop the shell from changing `!` and `>`.

A figure or screenshot, kept as PNG:

```bash
magick "<path to the original>" +profile '!icc,*' -resize '2400x>' public/images/news/<name>.png
```

On Linux with ImageMagick 6 (Ubuntu, Debian), the command is `convert` instead of `magick`, with the same options.

iPhone photos are often HEIC. ImageMagick reads them on macOS and Windows. If it cannot, ask the person to export the photo as JPEG (on a Mac: open it in Photos, then File > Export) and use that file.

Check the result: width, height and quality.

```bash
magick identify -format '%w %h %Q\n' public/images/news/lab-retreat-2026.jpg
```

(ImageMagick 6: `identify -format '%w %h %Q\n' <file>`.) Use these numbers for `width` and `height` in the data where the recipe asks for them. A 2400-pixel photo is usually 0.3 to 1.5 MB. If it is over 2 MB, run the command again with `-quality 80`.

Without ImageMagick on a Mac, the built-in `sips` can resize, but it keeps the location data, so use it only after the person confirms that is fine. First read the size with `sips -g pixelWidth -g pixelHeight "<original>"`. Only when the width is over 2400:

```bash
sips -s format jpeg -s formatOptions 85 --resampleWidth 2400 "<original>" --out public/images/news/<name>.jpg
```

## Before you open the pull request

- Only the files the recipe names changed (data, pictures, and the few code files a recipe allows).
- No raw colors, new fonts, new sizes or new components.
- The text is the person's, "Biorouter" is spelled right, and there is no donation link.
- Each new picture is an original, at most 2400 pixels wide, upright, without location data, with alt text and consent.
- `npm run build`, `npm run contribute:check` and `npm run qa:layout` pass for the changed pages.
