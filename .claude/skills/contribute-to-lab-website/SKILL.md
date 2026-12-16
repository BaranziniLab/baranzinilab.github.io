---
name: contribute-to-lab-website
description: Add, change, fix or propose anything on the Baranzini Lab website (baranzinilab.ucsf.edu, GitHub repository BaranziniLab/baranzinilab.github.io), such as a news item with a blurb and a picture, a new lab member, a member who left (alumni), an alumni update, a lab photo, a publication, a resource or software tool, a job opening, page text, an image, a typo, or a layout or design idea. Use it for any such request, including from someone with no programming or Git experience. It sets up the computer, gets the code, makes the change in the site's existing style, checks it, and opens a pull request for the lab's maintainers to review and merge.
---

# Contribute to the Baranzini Lab website

The canonical skill lives in `.agents/skills/contribute-to-lab-website/`, where Biorouter and Codex find it. This copy only lets Claude Code find it too. It is a plain file, not a symlink, because Git on Windows often checks symlinks out as text files.

Read and follow `../../../.agents/skills/contribute-to-lab-website/SKILL.md` (from the repository root: `.agents/skills/contribute-to-lab-website/SKILL.md`) from start to finish, together with its references in `.agents/skills/contribute-to-lab-website/references/`:

- `setup.md`: install commands for every tool on macOS, Windows and Linux
- `content-recipes.md`: which file to edit for each kind of request, with the exact data shapes
- `style-guardrails.md`: the style rules every change follows, and how to prepare pictures
- `pr-template.md`: the pull request title and body

If this copy and the canonical file ever disagree, the canonical file wins. When you change the skill, edit the canonical file, and keep this file's frontmatter identical to it.
