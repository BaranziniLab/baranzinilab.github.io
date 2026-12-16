# Pull request template

Every contribution ends in one pull request on BaranziniLab/baranzinilab.github.io. The maintainers who review it may not know the contributor or the request, so the title and body must stand on their own. The body below is the same as `.github/pull_request_template.md`, which GitHub shows when someone opens a pull request in the browser.

## Title

- Same as the commit subject: `<Area>: <what changed>`, under 72 characters. Areas in use: News, People, Alumni, Lab Photos, About, Research, Collaborators, Openings, Contact, Resources, Publications, Home.
- Examples: `News: lab retreat 2026`, `People: add Jane Doe`, `Alumni: Jane Doe moves to alumni`, `Openings: remove the bioinformatician position`, `Research: fix a typo on Genetics`.
- A layout or design proposal: `Proposal: <what changes>`, opened with `--draft`.

## How to fill in the body

- Write in plain words. Replace each `<!-- ... -->` comment with the answer, and delete the comments.
- Tick a box (`- [x]`) only when it is true. When an item does not apply (no pictures, nothing removed), tick it and add "(not applicable)".
- A change with no new text or pictures (most layout proposals) replaces the four "Content and permissions" lines with one line: `No new text or pictures.`
- "Pages to look at" lists paths, such as `/news/lab-retreat-2026`, so a maintainer can open them on a local preview.
- "Requested by" is the contributor's name as they gave it (Step 3.2 of the skill asks for it), and their role if they want it shown. Do not add their email or other personal details.
- "Screenshots": with `--attach`, reference each file in the body as `![The News page at desktop width](qa-output/contrib/news@1440.png)` and pass the same file with `--attach`; gh uploads it and rewrites the link. Without `--attach`, describe the change in words (what moved, what is new) and say that screenshots can be added in a comment.
- "Notes for the maintainers": anything they must decide, anything you noticed but did not change, any original-site text that changed, and for a proposal the problem, the trade-off, what `DESIGN.md` lacks, and each `DESIGN.md` rule that shaped or blocked the request, quoted with its section (for example: DESIGN.md 1.4, "No coloured section backgrounds, no decorative colour.").
- "Prepared with": the agent's name (Biorouter, Codex or Claude Code).

Write the body to a file outside the repository and pass it with `--body-file`, running the command from the website folder (gh finds the screenshots named in the body there):

```bash
gh pr create --repo BaranziniLab/baranzinilab.github.io --base main --head <head> \
  --title "News: lab retreat 2026" --body-file "${TMPDIR:-/tmp}/lab-pr.md" \
  --attach 'qa-output/contrib/news@1440.png#The News page at desktop width'
```

`<head>` is `contrib/<short-description>` with direct access, or `<login>:contrib/<short-description>` from a fork. Leave out `--attach` when `gh pr create --help` does not list it. On Windows PowerShell, put the command on one line (or end lines with a backtick instead of a backslash) and use `"$env:TEMP\lab-pr.md"`.

## Body

```markdown
## What this changes

<!-- One or two plain sentences: what a visitor will see that is new or different. -->

## Requested by

<!-- The contributor's name, and their role in the lab if they gave it. -->

## Pages to look at

<!-- One line per changed page, as a path on the site, for example /news/lab-retreat-2026 -->

-

## Content and permissions

- [ ] All text, names, dates and links come from the contributor; nothing was invented
- [ ] The contributor may publish every new picture, and the people in them agreed
- [ ] New pictures are originals, at most 2400 px wide, upright, with location data removed and alt text
- [ ] Text from the original site is unchanged, or the change is listed under Notes

## Style

- [ ] Uses the existing components, tokens and data shapes (DESIGN.md, CLAUDE.md): no new colors, fonts, sizes or components
- [ ] Removed or renamed pages redirect (src/data/legacy-redirects.json)

## Checks

- [ ] `npm run build` passes
- [ ] `npm run contribute:check` passes
- [ ] `npm run qa:layout` passes for the pages above at 1440, 768 and 390 px

## Screenshots

<!-- Attached screenshots, or the visual change described in words. -->

## Notes for the maintainers

<!-- Questions, anything left for the maintainers to decide, problems noticed elsewhere. For a proposal: the problem, the trade-off, what DESIGN.md lacks, and the DESIGN.md rules that shaped it, quoted with their sections. Write "None." if there is nothing. -->

Prepared with: <!-- Biorouter, Codex, Claude Code, or by hand -->
```

## Example: a news item

```markdown
## What this changes

Adds a news story, "Lab retreat 2026", dated December 5, 2026, with a group photo from the retreat. It appears first on the News page and in the home page's news list.

## Requested by

Jane Doe, graduate student

## Pages to look at

- /news/lab-retreat-2026
- /news
- /

## Content and permissions

- [x] All text, names, dates and links come from the contributor; nothing was invented
- [x] The contributor may publish every new picture, and the people in them agreed
- [x] New pictures are originals, at most 2400 px wide, upright, with location data removed and alt text
- [x] Text from the original site is unchanged, or the change is listed under Notes

## Style

- [x] Uses the existing components, tokens and data shapes (DESIGN.md, CLAUDE.md): no new colors, fonts, sizes or components
- [x] Removed or renamed pages redirect (src/data/legacy-redirects.json) (not applicable)

## Checks

- [x] `npm run build` passes
- [x] `npm run contribute:check` passes
- [x] `npm run qa:layout` passes for the pages above at 1440, 768 and 390 px

## Screenshots

![The News page at desktop width](qa-output/contrib/news@1440.png)

## Notes for the maintainers

None.

Prepared with: Claude Code
```
