---
name: contribute-to-lab-website
description: Add, change, fix or propose anything on the Baranzini Lab website (baranzinilab.ucsf.edu, GitHub repository BaranziniLab/baranzinilab.github.io), such as a news item with a blurb and a picture, a new lab member, a member who left (alumni), an alumni update, a lab photo, a publication, a resource or software tool, a job opening, page text, an image, a typo, or a layout or design idea. Use it for any such request, including from someone with no programming or Git experience. It sets up the computer, gets the code, makes the change in the site's existing style, checks it, and opens a pull request for the lab's maintainers to review and merge.
---

# Contribute to the Baranzini Lab website

You are helping a person change the Baranzini Lab website. Assume they have never used Git, GitHub, a terminal or a code editor. They describe what they want. You do everything else, and you finish by giving them the link to a pull request. A maintainer reviews the pull request and merges it, and the live site updates a few minutes after the merge.

| | |
| --- | --- |
| Live site | https://baranzinilab.ucsf.edu/ |
| Repository | https://github.com/BaranziniLab/baranzinilab.github.io (branch `main`; every push to `main` deploys) |
| Code | Vite 8, React 19, React Router 7, plain JSX and plain CSS |
| Content | `src/data/*.json`: all text, people, alumni, news, publications, openings, resources |
| Pictures | `public/images/<group>/<file>`, written in the data as `/images/<group>/<file>` |
| Rules | `CLAUDE.md` (content rules) and `DESIGN.md` (design system) at the repository root |

This skill's folder is `.agents/skills/contribute-to-lab-website/`. Its references:

- `references/setup.md`: the exact install command for every tool on macOS, Windows and Linux, with a check command for each.
- `references/content-recipes.md`: for each kind of request, the file to edit, the exact data shape with a real example, the pictures, and the pages to check.
- `references/style-guardrails.md`: the style rules every change follows, and how to prepare pictures.
- `references/pr-template.md`: the pull request title and body.

Other paths below are relative to the repository root.

## How to work with the person

- Use plain words. When a term is unavoidable, explain it once in a short clause: "a pull request (a request asking the website's maintainers to accept your change)".
- Ask one question at a time and wait for the answer.
- Before each step, say in one sentence what you are about to do and why. Example: "Next I'll install Git, the tool that keeps track of changes to the website. Is that OK?"
- Repeat the request back in one or two sentences, and get a yes before you change any file.
- The person does every sign-in, every password and every approval. Never ask for, look at or type a password, token, passkey or two-factor code. Website sign-ins happen in their browser.
- Ask before every install, and say what the tool is for.
- Do the work yourself. Ask the person to run a command only when you cannot, which is usually a prompt for the computer's administrator password that your shell cannot show. Then give exactly one line to copy, say how to open the terminal, and say what they will see.
- When something fails, fix it and tell them in one plain sentence what happened. Do not paste logs at them.
- At the end, sum up in plain words what changed and what happens next.

How the person opens a terminal, when they must run a line themselves:

- macOS: press Command+Space, type `Terminal`, press Return.
- Windows: open the Start menu, type `PowerShell`, open Windows PowerShell.
- Linux: press Ctrl+Alt+T (most desktops), or open Terminal from the app menu.

## Hard rules

1. Never push to `main`. Never merge a pull request. Never force-push (`git push --force`, `--force-with-lease`). Never delete branches or tags on GitHub. Never change repository or organization settings (Pages, the custom domain, branch protection, Actions, secrets, members).
2. Never commit secrets or private data: tokens, passwords, `.env` files, keys, or personal details the person did not ask to publish.
3. Never delete, move or edit `pkoi/` or `tkoi/`. They are published package documentation.
4. Content comes from the person. Never invent facts, names, titles, degrees, positions, quotes, dates, links, affiliations or publication details. If something is missing, ask. If they do not know it, leave it out (`null` where the data allows it). If they ask you to word a blurb, write it only from facts they gave, show it, and use it only after they approve the exact text.
5. Follow `DESIGN.md` and `CLAUDE.md` (distilled in `references/style-guardrails.md`). Reuse the existing components, tokens, page templates and data shapes. Never invent a new color, font, size, shadow, gradient, component or page pattern.
6. Keep the change as small as the request. Do not reformat files, rename things, fix unrelated problems or reword other text. Note anything else you notice in the pull request instead.
7. One request, one branch, one pull request.
8. Text from the original lab site is kept verbatim. Change it only when the person asks for that specific change, and say so in the pull request.
9. Pictures of people: the person confirms that they may publish the picture and that the people in it agreed. A new member's bio, photo and email go online only with that member's agreement.
10. Add files to a commit by name. Never `git add -A` or `git add .`.

## Step 1. Set up the computer

1. **Find the operating system.** In a shell, `uname -s` prints `Darwin` (macOS) or `Linux`. In PowerShell, `$env:OS` prints `Windows_NT`. Git Bash on Windows prints `MINGW64_NT...` for `uname -s`: use the Windows commands, and run PowerShell scripts as `powershell.exe -NoProfile -ExecutionPolicy Bypass -File <script> <options>`.

2. **Look for an existing copy of the code.** It is usually `~/baranzinilab.github.io` (Windows: `$HOME\baranzinilab.github.io`). A folder is the website if its `package.json` has `"name": "baranzini-lab-website"`. If you find it, `cd` into it.

3. **Run the setup check.** It changes nothing. Add `--with-images` (Windows: `-WithImages`) when the request includes a picture, and `--with-python` (`-WithPython`) for a publication.

   With the code already here:

   ```bash
   bash scripts/contribute/setup.sh --check
   ```

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\contribute\setup.ps1 -Check
   ```

   Without the code yet, download the script first:

   ```bash
   curl -fsSL -o "${TMPDIR:-/tmp}/lab-setup.sh" https://raw.githubusercontent.com/BaranziniLab/baranzinilab.github.io/main/scripts/contribute/setup.sh
   bash "${TMPDIR:-/tmp}/lab-setup.sh" --check
   ```

   ```powershell
   Invoke-WebRequest -UseBasicParsing -Uri https://raw.githubusercontent.com/BaranziniLab/baranzinilab.github.io/main/scripts/contribute/setup.ps1 -OutFile "$env:TEMP\lab-setup.ps1"
   powershell -NoProfile -ExecutionPolicy Bypass -File "$env:TEMP\lab-setup.ps1" -Check
   ```

   Each line reads `OK`, `MISSING` (install it), `OPTIONAL`, `LATER` (handled after the code is downloaded) or `TODO` (needs the person: Git name and email, GitHub sign-in). If the download fails, use the commands in `references/setup.md`.

4. **Install what is missing.** Tell the person, in plain words, what each missing tool is for: Git keeps track of changes; the GitHub CLI (`gh`) sends the change to GitHub; Node.js builds the website on their computer so you can check it; ImageMagick prepares pictures; Python adds publications. Ask for their OK, then run the same command with `--yes` instead of `--check` (Windows: `-Yes` instead of `-Check`).
   - macOS installs through Homebrew. Installing Homebrew needs the Mac's administrator password, and the person's account must be an administrator.
   - Windows installs through winget. Windows may ask "Do you want to allow this app to make changes to your device?": the person clicks Yes.
   - Linux installs through apt or dnf with `sudo`.
   - When a password is needed and your shell cannot ask for it, the script stops at `ACTION NEEDED` and prints one line. Ask the person to open a terminal, paste that line, press Return and type their computer password (nothing shows while they type). Wait until they say it finished.

   Then run the check again. A tool that was installed but is still "not found" means the terminal has an old PATH: see Troubleshooting.

5. **Git name and email** (when the check shows `TODO`). Explain that Git labels every change with a name and an email, and that both are public on GitHub. Ask for the name, then the email:

   ```bash
   git config --global user.name "Their Full Name"
   git config --global user.email "their.email@example.org"
   ```

   If they prefer a private address, use GitHub's after step 6: `<id>+<login>@users.noreply.github.com`, with the values of `gh api user --jq .id` and `gh api user --jq .login`.

6. **GitHub account and sign-in.**
   - Ask whether they have a GitHub account. If not, they create one at https://github.com/signup (free), choosing their own username and password. Wait until they say it is done.
   - Run `gh auth login --hostname github.com --web --git-protocol https`. It prints a one-time code (like `ABCD-1234`) and the address https://github.com/login/device. Give the person the code and the address. They open it, sign in, enter the code and click Authorize. The command finishes on its own.
   - If your command times out before they finish, ask them to run that same line in their own terminal and tell you when it says "Logged in as".
   - Then run `gh auth setup-git` (Git uses this sign-in when it sends changes), and confirm with `gh auth status`.

## Step 2. Get the code

1. **Check access.** Members of the BaranziniLab organization on GitHub with write access can send branches to the lab's repository directly. Everyone else works from a fork (their own copy on GitHub).

   ```bash
   gh api repos/BaranziniLab/baranzinilab.github.io --jq .permissions.push
   ```

   `true` means direct, `false` means fork.

2. **Get a copy into the home folder.** Do not use Desktop, Documents, OneDrive or iCloud folders: syncing slows the project down and can break it.
   - Direct, first time: `gh repo clone BaranziniLab/baranzinilab.github.io ~/baranzinilab.github.io` (Windows: `gh repo clone BaranziniLab/baranzinilab.github.io "$HOME\baranzinilab.github.io"`).
   - Fork, first time: go to the home folder (`cd ~`, Windows `cd $HOME`), then `gh repo fork BaranziniLab/baranzinilab.github.io --clone --default-branch-only`. This makes `<login>/baranzinilab.github.io` on GitHub and clones it into `baranzinilab.github.io`, with `origin` = the fork and `upstream` = the lab's repository.
   - Existing copy without write access whose `origin` is the lab's repository: `gh repo fork --remote=true` (origin becomes the fork, upstream the lab).
   - Existing copy: run `git status`. If it shows changes, ask what they are. Never discard someone's work.

   `cd` into the folder. Run every command from here on inside it.

3. **Make a branch** from the newest `main`. Use `origin` for direct access and `upstream` for a fork. The name is `contrib/` plus two to five lowercase words joined by hyphens, such as `contrib/news-retreat-2026`, `contrib/add-jane-doe` or `contrib/fix-typo-research`.

   ```bash
   git fetch origin
   git switch -c contrib/<short-description> origin/main
   ```

4. **Install the project.** Run the setup script again from the folder, now with `--yes` and the same `--with-images` or `--with-python` options as before: it installs the project packages (`npm ci`) and, when Google Chrome is missing, Playwright's Chromium for the checks. Then run the full check:

   ```bash
   bash scripts/contribute/setup.sh --yes
   npm run contribute:check
   ```

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\contribute\setup.ps1 -Yes
   npm.cmd run contribute:check
   ```

   Fix every `MISSING` and `FIX` line. Use `npm ci`, never `npm install` (it rewrites `package-lock.json`). On Windows, call `npm.cmd` and `npx.cmd` if PowerShell refuses to run `npm` (a script policy error).

## Step 3. Understand the request

1. **Find the recipe** in `references/content-recipes.md`:

   | The person wants to | Recipe |
   | --- | --- |
   | announce something, with a blurb and maybe a picture | News item |
   | add someone who joined the lab | New lab member |
   | mark someone as having left | Member leaves (to alumni) |
   | change an alumnus's position, place or years | Alumni update |
   | add a photo to the Lab Photos page | Lab Photos picture |
   | change words on a page, a bio, the footer, the home page | Page text |
   | fix a spelling mistake | Typo fix |
   | post or close a job | Job opening |
   | add or update a software tool or dataset | Resources entry |
   | add a paper | Publication |
   | change how something looks or is arranged | Layout or design proposal |

   If the request fits none of them, or needs several, say so in plain words and agree with the person on one change for this pull request.

2. **Ask only for what is missing**, one question at a time: the exact text, the date, the people's names as they should appear, links, a picture, and consent for pictures of people.

3. **Pictures.** Ask for the file itself. A picture pasted into a chat is often not saved anywhere you can copy it from, so ask the person to save the original (from their phone or camera, not a screenshot or a copy sent through a chat app, which are smaller) to a folder such as Downloads and tell you its name. Find it there, for example with `ls ~/Downloads` (Windows: `Get-ChildItem $HOME\Downloads`).

4. **Confirm the plan** in one or two sentences before you edit. Example: "I'll add a news item titled 'Lab retreat 2026', dated December 5, 2026, with your text and the group photo. It will appear at the top of the News page and on the home page. OK?"

## Step 4. Make the change

1. Read `references/style-guardrails.md` and the recipe. For anything visual, also read the `DESIGN.md` section the recipe names.
2. Edit the data files in place and keep their exact format: 2-space indentation, characters as they are (é, ’, – stay as they are; no `\u` escapes), the same key order as the neighboring entries, and a newline at the end of the file. If you write a JSON file from a script, Node's `JSON.stringify(data, null, 2) + '\n'` reproduces the format exactly; in Python use `json.dump(data, f, indent=2, ensure_ascii=False)`, open the file with `encoding='utf-8', newline='\n'`, and add the final newline.
3. HTML inside the data is plain semantic HTML: `p`, `h2` to `h4`, `ul`/`ol`/`li`, `a`, `strong`, `em`, `blockquote`, `figure`/`figcaption`, `img`. No `h1`, no `class` or `style` attributes, no scripts.
4. Prepare pictures as `references/style-guardrails.md` says and save them under the right `public/images/<group>/` folder with a lowercase, hyphenated file name.
5. **Layout or design requests:** build them only from the existing components, tokens and page patterns in `DESIGN.md`. If the request needs something the design system does not have, do not invent it. Make the smallest version that fits the existing system, open the pull request as a draft whose title starts with "Proposal:", and explain in it what the design system lacks and the trade-off.
6. Unless the request is a proposal about them, do not touch `src/styles/tokens.css`, `src/components/`, `src/App.jsx`, `vite.config.js`, `.github/workflows/`, `CLAUDE.md` or `DESIGN.md`.

## Step 5. Check it

1. **Build.** `npm run build` must finish without errors or warnings. Fix what it reports and run it again.
2. **Data check.** `npm run contribute:check` must report `Site data` as `OK` (valid JSON, house format, every picture path present).
3. **Preview for the person.** Start the development server in the background, then give the person the link to the changed page, for example http://localhost:5173/news, and ask whether it looks right. Each agent runs background commands its own way (see Notes per agent). In a plain shell:

   ```bash
   npm run dev -- --port 5173 --strictPort > "${TMPDIR:-/tmp}/lab-dev.log" 2>&1 &
   ```

   ```powershell
   Start-Process -WindowStyle Hidden -WorkingDirectory (Get-Location).Path -FilePath npm.cmd -ArgumentList 'run', 'dev', '--', '--port', '5173', '--strictPort'
   ```

4. **Layout check** on the pages you changed (the recipe lists them). Serve the production build on port 4173 in the background, wait until it answers, then run the check:

   ```bash
   npm run serve:qa > "${TMPDIR:-/tmp}/lab-qa.log" 2>&1 &
   for i in $(seq 1 120); do curl -sf http://localhost:4173/ >/dev/null && break; sleep 1; done
   npm run qa:layout -- --base http://localhost:4173 --routes /news,/news/<slug> --widths 1440,768,390
   ```

   ```powershell
   Start-Process -WindowStyle Hidden -WorkingDirectory (Get-Location).Path -FilePath npm.cmd -ArgumentList 'run', 'serve:qa'
   for ($i = 0; $i -lt 120; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri http://localhost:4173/).StatusCode -eq 200) { break } } catch { }; Start-Sleep -Seconds 1 }
   npm.cmd run qa:layout -- --base http://localhost:4173 --routes /news,/news/<slug> --widths 1440,768,390
   ```

   Fix every issue it reports on the pages you changed. The QA server does not pick up a new build, so stop it (step 7), start it again (`serve:qa` builds again), and rerun the check. An issue on a page your change does not touch goes into the pull request notes instead.

5. **Screenshots** for the person and the pull request:

   ```bash
   npm run qa:shots -- --base http://localhost:4173 --routes /news,/news/<slug> --widths 1440,390 --out qa-output/contrib
   ```

   The files are `qa-output/contrib/<page>@<width>.png` (`/news/x` becomes `news-x`, `/` becomes `home`). `qa-output/` is never committed. Look at them if you can view images, and fix anything that does not follow `DESIGN.md`.

6. **Show the person what changed**, in plain words: what the page looked like before and what it looks like now.

7. **Stop the servers** when you are done with them:

   ```bash
   for port in 5173 4173; do lsof -ti "tcp:$port" -sTCP:LISTEN | xargs kill 2>/dev/null; done
   ```

   ```powershell
   foreach ($port in 5173, 4173) { Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force } }
   ```

   On Linux without `lsof`, use `fuser -k 5173/tcp 4173/tcp`.

## Step 6. Submit

1. Run `git status`. Only the files you meant to change may be listed. Restore anything else you changed by accident with `git restore <file>`; ask if you are not sure what a file is.
2. Commit with a message in the repository's style, `<Area>: <what changed>` (under 72 characters), plus one or two sentences on why:

   ```bash
   git add src/data/news.json public/images/news/lab-retreat-2026.jpg
   git commit -m "News: lab retreat 2026" -m "Adds the retreat story with the group photo, as requested by Jane Doe."
   ```

3. Push the branch: `git push -u origin contrib/<short-description>`. For direct access, `origin` is the lab's repository; for a fork, it is the person's fork.
4. Write the pull request body from `references/pr-template.md` into a file outside the repository (`${TMPDIR:-/tmp}/lab-pr.md`, Windows `$env:TEMP\lab-pr.md`), then open the pull request:

   ```bash
   gh pr create --repo BaranziniLab/baranzinilab.github.io --base main \
     --head <head> --title "News: lab retreat 2026" --body-file "${TMPDIR:-/tmp}/lab-pr.md"
   ```

   `<head>` is `contrib/<short-description>` for direct access and `<login>:contrib/<short-description>` for a fork. For a layout or design proposal, add `--draft` and start the title with "Proposal:". If `gh pr create --help` lists `--attach`, add the screenshots, for example `--attach 'qa-output/contrib/news@1440.png#The News page at desktop width'`. Otherwise describe the visual change in words in the body, and tell the person they can drag the screenshot files into a comment on the pull request page.

5. Give the person the link and explain what happens next, in words like these: "Your change is ready for review: <link>. A maintainer of the lab website will look at it. If they ask for changes, GitHub will email you; open your agent in the website folder and say 'address the review comments on my pull request <link>'. Once it is merged, the live site updates within a few minutes. You don't need to do anything else."

## Later: review comments

When the person asks you to address review comments on their pull request:

1. Read them: `gh pr view <link> --comments`, and the comments on lines: `gh api repos/BaranziniLab/baranzinilab.github.io/pulls/<number>/comments --jq '.[] | {path, line, body}'`.
2. `cd` into the website folder and `git switch contrib/<short-description>`.
3. If the pull request page says the branch has conflicts, bring in the newest `main` with a merge, not a rebase (a rebase would need a force-push): `git fetch origin` (fork: `upstream`), then `git merge origin/main` (fork: `upstream/main`). In a data file, keep both sides' entries, in the file's order. Then `npm run build`.
4. Make the requested changes, run Step 5 again, commit, and `git push`. The pull request updates itself.
5. Show the person a short reply that says what you changed, and with their OK post it: `gh pr comment <link> --body-file <file>`.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `command not found` (or "not recognized") right after an install | The terminal still has the old PATH. macOS/Linux: open a new terminal, or run `eval "$(/opt/homebrew/bin/brew shellenv)"` (Apple silicon Mac) and `export PATH="$(brew --prefix node@22)/bin:$PATH"`. Windows: open a new PowerShell window, or run `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. If the agent's own shell keeps the old PATH, restart the agent. |
| macOS dialog "The git command requires the command line developer tools" | Ask the person to click Install and wait until it finishes, or run `xcode-select --install`. |
| `ACTION NEEDED` from a setup script | Give the person the printed line to run in their own terminal (it asks for the computer password). Then run the check again. |
| `winget` not found (Windows) | The person installs "App Installer" from the Microsoft Store (or https://aka.ms/getwinget), then runs the script again. |
| `npm` refused in PowerShell ("running scripts is disabled") | Use `npm.cmd` and `npx.cmd`. Do not change the execution policy unless the person agrees. |
| `gh auth login` timed out, or `gh auth status` says not logged in | Run it again and give the person the new code quickly, or have them run it in their own terminal. Then `gh auth setup-git`. |
| `git push` asks for a username or password | Run `gh auth setup-git` and push again. Never ask the person for a password or token. |
| `git push` rejected: "Permission denied" or 403 | No write access to the lab's repository: switch to the fork flow (`gh repo fork --remote=true`), then push to `origin` again and use `<login>:<branch>` as the head. |
| `git push` rejected: "GH007: Your push would publish a private email address" | Use the private address from Step 1.5: `git config --global user.email "<id>+<login>@users.noreply.github.com"`, then `git commit --amend --reset-author --no-edit` and push. |
| `npm ci` fails with `EBADENGINE` or "Unsupported engine", or the build fails on syntax | Node.js is too old: `node --version` must be 20.19+ or 22.12+. Install Node.js 22 (`references/setup.md`). |
| `npm ci` fails with `EPERM`, `EBUSY` or a locked file (Windows) | Stop the dev servers (Step 5.7), close editors that have the folder open, and run `npm ci` again. Move the folder out of OneDrive if it is there. |
| QA: "Could not start a browser for the checks" | Run `npx playwright install chromium` (Linux: `npx playwright install --with-deps chromium`), or install Google Chrome. |
| `Port 4173 is in use` or `Port 5173 is in use` | A server from earlier is still running: stop it (Step 5.7) and start again. |
| `qa:layout` reports `missing-asset` or `broken-image` | A picture path in the data does not match a file in `public/images/`. Check the spelling and the folder; names are case-sensitive on the live site. |
| The pull request says "This branch has conflicts" | Merge the newest `main` as in "Later: review comments", step 3. |
| `gh pr create` says a pull request already exists | Push the new commits to the same branch; the existing pull request updates. Give the person its link (`gh pr view --web` opens it). |

## Notes per agent

- **Biorouter** (https://biorouter.ucsf.edu/): finds this skill in the chat's working folder (`.agents/skills/`, and also `.claude/skills/`) and reads `AGENTS.md`. The working folder is chosen before the first message: click the folder shown under the message box and pick the website folder (or the home folder before the code exists). The Developer extension must be on to run commands (in the chat's + menu, under Extensions). Depending on the approval mode (Settings, Chats), Biorouter asks before running commands and before using folders outside the working folder: tell the person what each request is for so they can approve it.
- **Codex** (https://developers.openai.com/codex): reads `AGENTS.md` and finds this skill in `.agents/skills/` when it starts in the repository folder (`codex` in that folder, or the folder chosen as the project in the Codex app). Its sandbox may block network commands (installs, `gh`, `git push`); Codex then asks for approval, which the person gives.
- **Claude Code** (https://claude.com/product/claude-code): reads `CLAUDE.md` and finds `.claude/skills/contribute-to-lab-website/SKILL.md`, which points to this file. Start it in the repository folder (`claude` in that folder, or the folder chosen in the Claude desktop app). Use background runs for the servers. It asks before running commands, and the person approves.
- In every agent: if you started outside the repository, `cd` into it for each command, or restart the agent in the folder after Step 2 so it loads the project's rules and this skill. On Windows, PowerShell and Git Bash both work; use the PowerShell lines in PowerShell.
