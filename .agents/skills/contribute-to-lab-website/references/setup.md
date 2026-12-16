# Setup reference

The setup scripts (`scripts/contribute/setup.sh` for macOS and Linux, `scripts/contribute/setup.ps1` for Windows) run every command on this page for you. Use this page when a script cannot run, when one step fails, or to check a single tool by hand. Always ask the person before installing anything, and tell them what it is for.

## What the website needs

| Tool | What it is for | Version | Required |
| --- | --- | --- | --- |
| Git | Keeps track of changes and sends them to GitHub | 2.23 or newer (for `git switch`) | yes |
| GitHub CLI (`gh`) | Signs in to GitHub, makes forks, opens pull requests | any 2.x; newer ones can attach screenshots (`gh pr create --attach`) | yes |
| Node.js and npm | Build and preview the site, run the checks | 20.19+ or 22.12+ (Vite 8); newer versions such as 24 or 26 work too. Install 22: the deploy uses 22 | yes |
| A browser for the checks | `npm run qa:layout` and `npm run qa:shots` drive it | Google Chrome, or Playwright's Chromium | yes |
| ImageMagick | Prepare pictures: rotate, remove location data, resize | 6 or 7 | for pictures |
| Python 3 | The publication scripts in `scripts/publications/` | 3.8 or newer | for publications |

After everything is installed and the code is downloaded, run `npm run contribute:check` (Windows: `npm.cmd run contribute:check`) in the website folder. It checks all of the above, plus the Git name and email, the GitHub sign-in, the remotes and access, and the site data.

## macOS

Check first:

```bash
xcode-select -p            # prints a folder when Apple's Command Line Tools are installed
brew --version             # Homebrew
git --version
gh --version
node --version             # needs v20.19+ or v22.12+
npm --version
ls "/Applications/Google Chrome.app"
magick -version            # ImageMagick, for pictures
python3 --version          # for publications
```

On a Mac without the Command Line Tools, `git --version` and `python3 --version` open a dialog that offers to install them instead of printing a version. That is fine: the person clicks Install.

Install:

1. **Homebrew** (https://brew.sh), the package manager the other installs use. It needs the Mac's administrator password, and the person's account must be an administrator. It also installs Apple's Command Line Tools, which include Git. Ask the person to run this in Terminal:

   ```bash
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```

   On Apple silicon Macs (M1 and later), Homebrew lives in `/opt/homebrew`, which is not on the PATH yet. Add it for new terminals and for this one:

   ```bash
   echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
   eval "$(/opt/homebrew/bin/brew shellenv)"
   ```

   Intel Macs use `/usr/local`, which is already on the PATH.

   Without Homebrew, Git alone comes from `xcode-select --install` (a dialog: click Install).

2. **Git, GitHub CLI, Node.js 22:**

   ```bash
   brew install git gh node@22
   ```

3. **Put Node.js 22 on the PATH.** `node@22` is "keg-only": Homebrew does not link it into its `bin` folder. Add its folder for new terminals (bash users write to `~/.bash_profile` instead of `~/.zprofile`) and for this one:

   ```bash
   echo 'export PATH="'"$(brew --prefix node@22)"'/bin:$PATH"' >> ~/.zprofile
   export PATH="$(brew --prefix node@22)/bin:$PATH"
   node --version
   ```

   An agent's shell may not read `~/.zprofile`. Then start each command with the setup script's PATH line, which adds Homebrew and `node@22` only when the shell lacks them: `eval "$(bash scripts/contribute/setup.sh --print-path)" && node --version`.

4. **Browser for the checks.** Google Chrome, if it is installed, is used as it is. Otherwise install Playwright's Chromium inside the website folder (no administrator password; a few hundred megabytes in `~/Library/Caches/ms-playwright`):

   ```bash
   npx playwright install chromium
   ```

   Or install Chrome itself: `brew install --cask google-chrome`.

5. **Optional:** `brew install imagemagick` (pictures), `brew install python` (publications; the Command Line Tools' `python3` also works).

## Windows

Use Windows PowerShell (Start menu, type PowerShell). winget, the Windows Package Manager, comes with Windows 10 (1809 and later) and Windows 11 as "App Installer".

Check first:

```powershell
winget --version
git --version
gh --version
node --version                 # needs v20.19+ or v22.12+
npm.cmd --version
Test-Path "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
magick -version                # ImageMagick, for pictures
py -3 --version                # Python, for publications
```

Install (each may show "Do you want to allow this app to make changes to your device?": the person clicks Yes):

```powershell
winget install --id Git.Git -e --source winget
winget install --id GitHub.cli -e --source winget
winget install --id OpenJS.NodeJS.22 -e --source winget
```

`OpenJS.NodeJS.LTS` (currently Node.js 24) also works: any Node.js from 22.12 on is fine. When an agent runs winget without a person at the keyboard, add `--accept-package-agreements --accept-source-agreements` (after the person agreed to the installs).

Then close PowerShell and open a new one, or add the new folders to the current window's PATH (this keeps what is already there):

```powershell
$env:Path = $env:Path + ';' + [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
```

Browser for the checks: Google Chrome, if installed, is used as it is. Otherwise, inside the website folder:

```powershell
npx.cmd playwright install chromium
```

Or install Chrome: `winget install --id Google.Chrome -e --source winget`.

Optional:

```powershell
winget install --id ImageMagick.ImageMagick -e --source winget
winget install --id Python.Python.3.13 -e --source winget
```

Notes:

- If winget is missing, the person installs "App Installer" from the Microsoft Store, or opens https://aka.ms/getwinget.
- If PowerShell refuses `npm` with "running scripts is disabled on this system", call `npm.cmd` and `npx.cmd` instead. Do not change the execution policy unless the person agrees.
- The setup script runs with `-ExecutionPolicy Bypass` for that one run only; it changes no setting.
- Keep the website folder out of OneDrive (use `$HOME\baranzinilab.github.io`): syncing locks files while npm installs them.
- Python's installer may leave a `python` command that only opens the Microsoft Store. Use the `py -3` launcher.

## Linux: Debian and Ubuntu (apt)

Check first:

```bash
git --version
gh --version
node --version             # needs v20.19+ or v22.12+
npm --version
google-chrome --version
ls ~/.cache/ms-playwright  # Playwright's Chromium, if installed
magick -version || convert -version
python3 --version
```

Install (each `sudo` line asks for the computer's password):

```bash
sudo apt-get update
sudo apt-get install -y git curl ca-certificates gnupg
```

GitHub CLI, from GitHub's own apt repository (the distribution's `gh` is often old):

```bash
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg > /dev/null
sudo chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list > /dev/null
sudo apt-get update
sudo apt-get install -y gh
```

Node.js 22 from NodeSource (Ubuntu's own Node.js is too old on most releases). This runs NodeSource's official install script as root, as its own instructions say:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource_setup.sh
sudo -E bash /tmp/nodesource_setup.sh
sudo apt-get install -y nodejs
node --version
```

Without administrator rights, use nvm instead (per user, no `sudo`):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
. "$HOME/.nvm/nvm.sh"
nvm install 22
```

New terminals load nvm through `~/.bashrc`. An agent's shell may not read that file: then start each command with `. "$HOME/.nvm/nvm.sh" &&`.

Browser for the checks, inside the website folder (`--with-deps` installs the system libraries Chromium needs, with `sudo`):

```bash
npx playwright install --with-deps chromium
```

Optional: `sudo apt-get install -y imagemagick python3`. Ubuntu's ImageMagick 6 names its command `convert` instead of `magick`; use the same options.

## Linux: Fedora and RHEL (dnf)

Check what Node.js the system offers before installing it:

```bash
dnf -q repoquery --latest-limit 1 --qf '%{version}\n' nodejs   # needs 20.19+ or 22.12+
```

Install (use the system's `nodejs npm` only when that version is new enough; otherwise leave them out and use NodeSource below):

```bash
sudo dnf install -y git gh nodejs npm
node --version
```

If `gh` is not in the system's repositories, add GitHub's:

```bash
sudo dnf install -y 'dnf-command(config-manager)'
sudo dnf config-manager addrepo --from-repofile=https://cli.github.com/packages/rpm/gh-cli.repo   # dnf 5
# dnf 4: sudo dnf config-manager --add-repo https://cli.github.com/packages/rpm/gh-cli.repo
sudo dnf install -y gh --repo gh-cli
```

If Node.js is too old, install 22 from NodeSource. On RHEL 8 and 9, first turn off the system's `nodejs` module, which would otherwise hide NodeSource's package (Fedora has no modules; the line does nothing there):

```bash
sudo dnf module disable -y nodejs
curl -fsSL https://rpm.nodesource.com/setup_22.x -o /tmp/nodesource_setup.sh
sudo bash /tmp/nodesource_setup.sh
sudo dnf install -y nodejs
sudo dnf upgrade -y nodejs     # replaces an older system Node.js, if one was installed
```

Without administrator rights, use nvm as on Debian and Ubuntu.

Browser: `npx playwright install chromium` inside the website folder. Playwright installs Chromium's system libraries only on Debian and Ubuntu; if Chromium does not start on Fedora, install Google Chrome (x86_64): `sudo dnf install -y https://dl.google.com/linux/direct/google-chrome-stable_current_x86_64.rpm`.

Optional: `sudo dnf install -y ImageMagick python3`.

## Every system: Git name and email

Git labels each change with a name and an email, and both are public on GitHub. Ask the person for them:

```bash
git config --global user.name "Their Full Name"
git config --global user.email "their.email@example.org"
git config --global user.name    # check
```

For a private address, after signing in: `gh api user --jq .id` and `gh api user --jq .login` give the two parts of `<id>+<login>@users.noreply.github.com`.

## Every system: GitHub account and sign-in

1. No account yet: the person signs up at https://github.com/signup (free) with an email they read, and picks their own username and password.
2. Sign in from the terminal:

   ```bash
   gh auth login --hostname github.com --web --git-protocol https
   ```

   It prints a one-time code and https://github.com/login/device. The person opens the address, enters the code and clicks Authorize. If the command waits for Enter or times out in the agent's shell, the person runs it in their own terminal instead.
3. Let Git use that sign-in, and check it:

   ```bash
   gh auth setup-git
   gh auth status
   ```

Never ask for, or type, the person's password, a personal access token or a two-factor code.

## Folder and code

- Put the code in a new, empty folder in the home folder, such as `~/baranzinilab-website` (Windows `$HOME\baranzinilab-website`). Avoid synced folders (Desktop, Documents, iCloud, OneDrive).
- Install the project's packages with `npm ci`, never `npm install`.
- The QA scripts use the system Chrome first and Playwright's Chromium when Chrome is missing (`scripts/qa/lib.mjs`).
- Local servers: `npm run serve:dev` (to look at the site) and `npm run serve:qa -- --port auto` (the build, for the checks) pick a free port and print `READY <address>`; `npm run serve:stop` stops them. The QA scripts refuse a local address that does not serve this folder's build.
