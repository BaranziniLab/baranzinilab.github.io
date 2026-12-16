#!/usr/bin/env bash
# Set up a Mac or a Linux computer to work on the Baranzini Lab website.
#
#   bash scripts/contribute/setup.sh --check    report what is present and what is missing; change nothing
#   bash scripts/contribute/setup.sh            show what it will install, ask, then install it
#   bash scripts/contribute/setup.sh --yes      install without asking (for an agent, after the person agreed)
#   eval "$(bash scripts/contribute/setup.sh --print-path)"
#                                               put Homebrew and Node.js 22 on this shell's PATH, for a shell
#                                               that did not read the profile (prints nothing when not needed)
#
#   --with-images   also install ImageMagick (to prepare pictures)
#   --with-python   also install Python 3 (to add publications)
#
# Installs Git, the GitHub CLI (gh) and Node.js 22 with Homebrew on macOS, and with apt or dnf on
# Linux. Inside a copy of the website it then installs the project packages (npm ci) and, when Google
# Chrome is missing, Playwright's Chromium for the QA checks. Anything already present is left alone,
# so it is safe to run again. Steps that need the computer's administrator password (Homebrew, apt,
# dnf) ask for it in a terminal; when no terminal can ask (an agent's shell), the script stops and
# prints the one command the person should run in their own Terminal window.
#
# Windows: use scripts/contribute/setup.ps1.
set -euo pipefail

SCRIPT_PATH="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"
CHECK=0
YES=0
WITH_IMAGES=0
WITH_PYTHON=0
PRINT_PATH=0
for arg in "$@"; do
  case "$arg" in
    --check) CHECK=1 ;;
    --yes | -y) YES=1 ;;
    --with-images) WITH_IMAGES=1 ;;
    --with-python) WITH_PYTHON=1 ;;
    --print-path) PRINT_PATH=1 ;;
    -h | --help)
      sed -n '2,21p' "$SCRIPT_PATH" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (use --check, --yes, --with-images, --with-python, --print-path or --help)" >&2
      exit 64
      ;;
  esac
done

OS="$(uname -s)"
ARCH="$(uname -m)"
case "$OS" in
  Darwin) PLATFORM=macos ;;
  Linux) PLATFORM=linux ;;
  *)
    echo "This script is for macOS and Linux. On Windows, run in PowerShell:" >&2
    echo "  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\\contribute\\setup.ps1 -Check" >&2
    exit 1
    ;;
esac

PKG=""
if [ "$PLATFORM" = linux ]; then
  if command -v apt-get >/dev/null 2>&1; then
    PKG=apt
  elif command -v dnf >/dev/null 2>&1; then
    PKG=dnf
  fi
fi

# ------------------------------------------------------------------ where the website copy is
is_repo() { [ -f "$1/package.json" ] && grep -q '"name": "baranzini-lab-website"' "$1/package.json"; }
REPO=""
CANDIDATE="$(cd "$(dirname "$SCRIPT_PATH")/../.." 2>/dev/null && pwd || true)"
if [ -n "$CANDIDATE" ] && is_repo "$CANDIDATE"; then
  REPO="$CANDIDATE"
elif is_repo "$PWD"; then
  REPO="$PWD"
fi

# ------------------------------------------------------------------ helpers
have() { command -v "$1" >/dev/null 2>&1; }
say() { printf '%s\n' "$*"; }
row() { printf '  %-9s %-26s %s\n' "$1" "$2" "$3"; }

# Homebrew may be installed but not on PATH yet (a fresh install, or a shell without ~/.zprofile).
BREW_LOADED=""
load_brew() {
  if ! have brew; then
    for b in /opt/homebrew/bin/brew /usr/local/bin/brew /home/linuxbrew/.linuxbrew/bin/brew; do
      if [ -x "$b" ]; then
        eval "$("$b" shellenv)"
        BREW_LOADED="$b"
        break
      fi
    done
  fi
}
[ "$PLATFORM" = macos ] && load_brew

# The profile a login shell reads, for PATH lines that must survive a new terminal.
login_profile() {
  case "${SHELL:-}" in
    */bash) echo "$HOME/.bash_profile" ;;
    *) echo "$HOME/.zprofile" ;;
  esac
}
add_to_profile() {
  local line="$1" profile
  profile="$(login_profile)"
  touch "$profile"
  if ! grep -qxF "$line" "$profile"; then
    printf '\n%s\n' "$line" >>"$profile"
    say "  Added to $profile: $line"
  fi
}

# Node.js: the site's build tool (Vite 8) needs ^20.19 or >=22.12 (newer versions such as 24 or 26
# work too); the deploy uses 22.
node_version() { node --version 2>/dev/null | sed 's/^v//' || true; }
version_ok() {
  local v="$1" major minor
  [ -n "$v" ] || return 1
  major="${v%%.*}"
  minor="$(echo "$v" | cut -d. -f2)"
  case "$major$minor" in *[!0-9]* | "") return 1 ;; esac
  [ "$major" -gt 22 ] || { [ "$major" -eq 22 ] && [ "$minor" -ge 12 ]; } || { [ "$major" -eq 20 ] && [ "$minor" -ge 19 ]; }
}
node_ok() { version_ok "$(node_version)"; }

# Homebrew's node@22 is "keg-only": Homebrew does not link it into its bin folder, so a shell that has
# not read the PATH line this script adds to the profile does not find it. Put it first on PATH when
# node is missing or too old.
NODE_KEG_BIN=""
load_node_keg() {
  node_ok && return 0
  local prefix
  for prefix in "${HOMEBREW_PREFIX:-}" /opt/homebrew /usr/local /home/linuxbrew/.linuxbrew; do
    if [ -n "$prefix" ] && [ -x "$prefix/opt/node@22/bin/node" ]; then
      NODE_KEG_BIN="$prefix/opt/node@22/bin"
      export PATH="$NODE_KEG_BIN:$PATH"
      return 0
    fi
  done
}
[ "$PLATFORM" = macos ] && load_node_keg

# --print-path: the lines that put Homebrew and Node.js 22 on PATH, for `eval` in a shell that lacks them.
if [ $PRINT_PATH = 1 ]; then
  if [ -n "$BREW_LOADED" ]; then printf 'eval "$(%s shellenv)"\n' "$BREW_LOADED"; fi
  if [ -n "$NODE_KEG_BIN" ]; then printf 'export PATH="%s:$PATH"\n' "$NODE_KEG_BIN"; fi
  exit 0
fi
PATH_HINT="eval \"\$(bash \"$SCRIPT_PATH\" --print-path)\""

# On a Mac without the Command Line Tools, /usr/bin/git only opens an install dialog; treat it as missing.
git_ok() {
  if [ "$PLATFORM" = macos ] && [ "$(command -v git 2>/dev/null)" = /usr/bin/git ] && ! xcode-select -p >/dev/null 2>&1; then
    return 1
  fi
  git --version >/dev/null 2>&1
}
python_ok() {
  if [ "$PLATFORM" = macos ] && [ "$(command -v python3 2>/dev/null)" = /usr/bin/python3 ] && ! xcode-select -p >/dev/null 2>&1; then
    return 1
  fi
  python3 --version >/dev/null 2>&1
}
magick_ok() { have magick || { [ "$PLATFORM" = linux ] && have convert; }; }
# Where Playwright's channel "chrome" looks for Google Chrome.
chrome_ok() {
  if [ "$PLATFORM" = macos ]; then
    [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]
  else
    [ -x /opt/google/chrome/chrome ]
  fi
}
packages_ok() {
  [ -n "$REPO" ] && [ -f "$REPO/node_modules/.package-lock.json" ] &&
    ! [ "$REPO/package-lock.json" -nt "$REPO/node_modules/.package-lock.json" ]
}
chromium_ok() {
  packages_ok || return 1
  (cd "$REPO" && node -e "const {chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)") >/dev/null 2>&1
}

# Commands that need the administrator password: run directly as root, through sudo when a terminal
# can ask for the password (or sudo needs none), otherwise not at all.
sudo_usable() {
  [ "$(id -u)" -eq 0 ] && return 0
  have sudo || return 1
  sudo -n true 2>/dev/null && return 0
  [ -t 0 ]
}
as_root() { if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo "$@"; fi; }
as_root_env() { if [ "$(id -u)" -eq 0 ]; then "$@"; else sudo -E "$@"; fi; }
need_person() {
  say ""
  say "ACTION NEEDED: the next step needs the computer's administrator password, and this window cannot ask for it."
  say "Ask the person to open a Terminal window, paste this line, press Return, and type their computer password"
  say "when asked (nothing shows while they type):"
  say ""
  say "  bash \"$SCRIPT_PATH\" --yes$([ $WITH_IMAGES = 1 ] && echo ' --with-images')$([ $WITH_PYTHON = 1 ] && echo ' --with-python')"
  say ""
  say "Then run this script again with --check."
  exit 3
}

install_hint() {
  case "$PLATFORM:$PKG:$1" in
    macos:*:brew) echo '/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"' ;;
    macos:*:git) echo "brew install git (or: xcode-select --install)" ;;
    macos:*:gh) echo "brew install gh" ;;
    macos:*:node) echo "brew install node@22" ;;
    macos:*:python) echo "brew install python (or: xcode-select --install)" ;;
    macos:*:magick) echo "brew install imagemagick" ;;
    linux:apt:git) echo "sudo apt-get install -y git" ;;
    linux:apt:gh) echo "add GitHub's apt repository, then sudo apt-get install -y gh (see references/setup.md)" ;;
    linux:apt:node) echo "NodeSource 22.x: curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs" ;;
    linux:apt:python) echo "sudo apt-get install -y python3" ;;
    linux:apt:magick) echo "sudo apt-get install -y imagemagick" ;;
    linux:dnf:git) echo "sudo dnf install -y git" ;;
    linux:dnf:gh) echo "sudo dnf install -y gh" ;;
    linux:dnf:node) echo "sudo dnf install -y nodejs npm, or Node.js 22 from NodeSource when the system's is too old (see references/setup.md)" ;;
    linux:dnf:python) echo "sudo dnf install -y python3" ;;
    linux:dnf:magick) echo "sudo dnf install -y ImageMagick" ;;
    *:browser) echo "npx playwright install$([ "$PLATFORM" = linux ] && echo ' --with-deps') chromium (inside the website folder)" ;;
    *:packages) echo "npm ci (inside the website folder)" ;;
    *) echo "install it with your package manager" ;;
  esac
}

# Plain names for the short ids in MISSING.
friendly() {
  local out="" x name
  for x in "$@"; do
    case "$x" in
      brew) name="Homebrew" ;;
      git) name="Git" ;;
      gh) name="GitHub CLI (gh)" ;;
      node) name="Node.js 22 (with npm)" ;;
      python) name="Python 3" ;;
      magick) name="ImageMagick" ;;
      browser) name="Playwright's Chromium (for the checks)" ;;
      packages) name="the project packages (npm ci)" ;;
      *) name="$x" ;;
    esac
    out="${out:+$out, }$name"
  done
  printf '%s' "$out"
}

# ------------------------------------------------------------------ report
MISSING=()
report() {
  MISSING=()
  say ""
  say "Baranzini Lab website: computer setup ($PLATFORM${PKG:+, $PKG}, $ARCH)"
  say ""
  if [ -n "$BREW_LOADED$NODE_KEG_BIN" ]; then
    local missing_here=""
    [ -n "$BREW_LOADED" ] && missing_here="Homebrew"
    [ -n "$NODE_KEG_BIN" ] && missing_here="${missing_here:+$missing_here or }Node.js 22"
    row NOTE PATH "this shell does not find $missing_here by itself; start each command with: $PATH_HINT &&"
  fi
  if [ "$PLATFORM" = macos ]; then
    if have brew; then row OK Homebrew "$(brew --version 2>/dev/null | head -n1 | sed 's/^Homebrew //')"; else row MISSING Homebrew "$(install_hint brew)"; MISSING+=(brew); fi
  elif [ -z "$PKG" ]; then
    row NOTE "Package manager" "neither apt nor dnf found: install the tools below by hand (references/setup.md)"
  fi

  if git_ok; then row OK Git "$(git --version | sed 's/^git version //')"; else row MISSING Git "$(install_hint git)"; MISSING+=(git); fi
  if have gh; then row OK "GitHub CLI (gh)" "$(gh --version | head -n1 | awk '{print $3}')"; else row MISSING "GitHub CLI (gh)" "$(install_hint gh)"; MISSING+=(gh); fi
  if node_ok; then
    row OK Node.js "v$(node_version)"
  elif have node; then
    row MISSING Node.js "v$(node_version) is too old (needs 20.19+ or 22.12+): $(install_hint node)"
    MISSING+=(node)
  else
    row MISSING Node.js "$(install_hint node)"
    MISSING+=(node)
  fi
  if node_ok && have npm; then
    row OK npm "$(npm --version 2>/dev/null)"
  elif node_ok; then
    row MISSING npm "$(install_hint node)"
    MISSING+=(node)
  else
    row MISSING npm "comes with Node.js"
  fi

  if chrome_ok; then
    row OK "Browser for checks" "Google Chrome"
  elif chromium_ok; then
    row OK "Browser for checks" "Playwright's Chromium"
  elif [ -n "$REPO" ]; then
    row MISSING "Browser for checks" "$(install_hint browser)"
    MISSING+=(browser)
  else
    row LATER "Browser for checks" "set up after the code is downloaded (run this script again inside the website folder)"
  fi

  if python_ok; then
    row OK "Python 3" "$(python3 --version 2>&1 | sed 's/^Python //')"
  elif [ $WITH_PYTHON = 1 ]; then
    row MISSING "Python 3" "$(install_hint python)"
    MISSING+=(python)
  else
    row OPTIONAL "Python 3" "only to add publications (--with-python): $(install_hint python)"
  fi
  if magick_ok; then
    row OK ImageMagick "$( (magick -version 2>/dev/null || convert -version 2>/dev/null) | head -n1 | awk '{print $3}')"
  elif [ $WITH_IMAGES = 1 ]; then
    row MISSING ImageMagick "$(install_hint magick)"
    MISSING+=(magick)
  else
    row OPTIONAL ImageMagick "only to prepare pictures (--with-images): $(install_hint magick)"
  fi

  if git_ok; then
    local name email
    name="$(git config --global user.name 2>/dev/null || true)"
    email="$(git config --global user.email 2>/dev/null || true)"
    if [ -n "$name" ] && [ -n "$email" ]; then row OK "Git name and email" "$name <$email>"; else row TODO "Git name and email" "ask the person: git config --global user.name \"Name\"; git config --global user.email \"email\""; fi
  fi
  if have gh; then
    if gh auth status >/dev/null 2>&1; then row OK "GitHub sign-in" "signed in"; else row TODO "GitHub sign-in" "gh auth login --web --git-protocol https (the person finishes in the browser)"; fi
  fi

  if [ -n "$REPO" ]; then
    if packages_ok; then row OK "Project packages" "installed in $REPO"; elif node_ok; then row MISSING "Project packages" "$(install_hint packages)"; MISSING+=(packages); else row LATER "Project packages" "installed once Node.js is"; MISSING+=(packages); fi
  else
    row LATER "Website code" "not downloaded yet (Step 2 of the skill)"
  fi
  say ""
}

report
if [ $CHECK = 1 ]; then
  if [ ${#MISSING[@]} -eq 0 ]; then
    say "Nothing to install."
    exit 0
  fi
  say "Missing: $(friendly ${MISSING[@]+"${MISSING[@]}"}). To install, run this script again with --yes instead of --check (after the person agrees)."
  exit 1
fi

if [ ${#MISSING[@]} -eq 0 ]; then
  say "Nothing to install."
  exit 0
fi

# ------------------------------------------------------------------ plan and confirmation
wants() { local x; for x in ${MISSING[@]+"${MISSING[@]}"}; do [ "$x" = "$1" ] && return 0; done; return 1; }
# Tools that come from Homebrew, apt or dnf (the project packages and the browser come from npm).
wants_system() { wants brew || wants git || wants gh || wants node || wants python || wants magick; }

say "This will install: $(friendly ${MISSING[@]+"${MISSING[@]}"})."
if wants_system; then
  if [ "$PLATFORM" = macos ]; then
    say "Homebrew (https://brew.sh) installs the tools. Installing Homebrew itself needs the Mac's administrator password."
  elif [ -n "$PKG" ]; then
    say "$PKG installs the tools. It needs the computer's administrator password (sudo), because it adds software for all users."
  else
    say "This Linux has neither apt nor dnf. Install the missing tools by hand (references/setup.md)."
    exit 1
  fi
fi
if [ $YES = 0 ]; then
  if [ -t 0 ]; then
    read -r -p "Install now? [y/N] " answer
    case "$answer" in y | Y | yes | YES) ;; *) say "Nothing installed."; exit 0 ;; esac
  else
    say "Run again with --yes after the person agrees to these installs."
    exit 2
  fi
fi

# ------------------------------------------------------------------ macOS
install_macos() {
  if wants brew; then
    if ! sudo_usable; then need_person; fi
    say "Installing Homebrew (it may ask for the Mac's password and install Apple's Command Line Tools)..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    load_brew
    if [ -x /opt/homebrew/bin/brew ]; then add_to_profile 'eval "$(/opt/homebrew/bin/brew shellenv)"'; fi
    have brew || { say "Homebrew did not install. See references/setup.md."; exit 1; }
  fi
  if wants git && ! git_ok; then brew install git; fi
  if wants gh; then brew install gh; fi
  if wants node; then
    brew install node@22
    local prefix
    prefix="$(brew --prefix node@22)"
    # node@22 is "keg-only" (not linked into Homebrew's bin), so put it first on PATH.
    add_to_profile "export PATH=\"$prefix/bin:\$PATH\""
    export PATH="$prefix/bin:$PATH"
    NODE_KEG_BIN="$prefix/bin"
  fi
  if wants python && ! python_ok; then brew install python; fi
  if wants magick; then brew install imagemagick; fi
}

# ------------------------------------------------------------------ Linux
install_linux_apt() {
  wants_system || return 0
  if ! sudo_usable; then need_person; fi
  as_root apt-get update
  as_root apt-get install -y ca-certificates curl gnupg
  if wants git; then as_root apt-get install -y git; fi
  if wants gh; then
    # GitHub's own apt repository (https://github.com/cli/cli/blob/trunk/docs/install_linux.md).
    local key
    key="$(mktemp)"
    curl -fsSL -o "$key" https://cli.github.com/packages/githubcli-archive-keyring.gpg
    as_root mkdir -p -m 755 /etc/apt/keyrings
    as_root install -m 644 "$key" /etc/apt/keyrings/githubcli-archive-keyring.gpg
    rm -f "$key"
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" |
      as_root tee /etc/apt/sources.list.d/github-cli.list >/dev/null
    as_root apt-get update
    as_root apt-get install -y gh
  fi
  if wants node; then
    # The distribution's Node.js is often too old; NodeSource publishes Node.js 22 for apt. Its script
    # is the official install step (downloaded first, then run as root).
    local setup
    setup="$(mktemp)"
    curl -fsSL -o "$setup" https://deb.nodesource.com/setup_22.x
    as_root_env bash "$setup"
    rm -f "$setup"
    as_root apt-get install -y nodejs
  fi
  if wants python; then as_root apt-get install -y python3; fi
  if wants magick; then as_root apt-get install -y imagemagick; fi
}

install_linux_dnf() {
  wants_system || return 0
  if ! sudo_usable; then need_person; fi
  if wants git; then as_root dnf install -y git; fi
  if wants gh; then
    if ! as_root dnf install -y gh; then
      # GitHub's own rpm repository, for systems whose repositories have no gh.
      as_root dnf install -y 'dnf-command(config-manager)' || true
      as_root dnf config-manager addrepo --from-repofile=https://cli.github.com/packages/rpm/gh-cli.repo 2>/dev/null ||
        as_root dnf config-manager --add-repo https://cli.github.com/packages/rpm/gh-cli.repo
      as_root dnf install -y gh --repo gh-cli
    fi
  fi
  if wants node; then
    # Use the system's Node.js only when it is new enough; otherwise NodeSource's Node.js 22.
    local offered
    offered="$(dnf -q repoquery --latest-limit 1 --qf '%{version}\n' nodejs 2>/dev/null | tail -n 1 || true)"
    if version_ok "$offered"; then
      as_root dnf install -y nodejs npm
    else
      # On RHEL 8 and 9 a nodejs module stream hides NodeSource's package: turn it off (Fedora has no
      # modules, so this does nothing there). NodeSource's script is its official install step.
      as_root dnf module disable -y nodejs >/dev/null 2>&1 || true
      local setup
      setup="$(mktemp)"
      curl -fsSL -o "$setup" https://rpm.nodesource.com/setup_22.x
      as_root bash "$setup"
      rm -f "$setup"
      as_root dnf install -y nodejs
      # An older Node.js from the system may already be installed: move it to NodeSource's 22.
      as_root dnf upgrade -y nodejs || true
    fi
  fi
  if wants python; then as_root dnf install -y python3; fi
  if wants magick; then as_root dnf install -y ImageMagick; fi
}

case "$PLATFORM:$PKG" in
  macos:*) install_macos ;;
  linux:apt) install_linux_apt ;;
  linux:dnf) install_linux_dnf ;;
esac
hash -r

# ------------------------------------------------------------------ project packages and browser
if [ -n "$REPO" ] && node_ok; then
  if ! packages_ok; then
    say "Installing the project packages (npm ci) in $REPO..."
    (cd "$REPO" && npm ci)
  fi
  if ! chrome_ok && ! chromium_ok; then
    say "Google Chrome is not installed, so installing Playwright's Chromium for the QA checks..."
    if [ "$PLATFORM" = linux ] && [ "$PKG" = apt ] && sudo_usable; then
      (cd "$REPO" && npx playwright install --with-deps chromium)
    else
      (cd "$REPO" && npx playwright install chromium)
    fi
  fi
fi

report
if [ ${#MISSING[@]} -eq 0 ]; then
  say "Done. If a command is still not found in this shell, start it with: $PATH_HINT &&"
  say "(or open a new terminal, or restart the agent)."
else
  say "Still missing: $(friendly ${MISSING[@]+"${MISSING[@]}"}). Open a new terminal, run this script again, and see references/setup.md."
  exit 1
fi
