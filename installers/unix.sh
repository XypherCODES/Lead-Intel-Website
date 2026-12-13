#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Lead Intel installer for macOS and Linux.
# Run it from Terminal:   bash ~/Downloads/lead-intel-installer.sh
# Nothing needs sudo. Everything goes into ~/LeadIntel:
#   - a private copy of Node.js in ~/LeadIntel/runtime
#   - Lead Intel from GitHub in ~/LeadIntel/app
#   - your AI API key (tested before it is saved) in ~/LeadIntel/app/.env
# Run it again (or use "Update Lead Intel") to update. Your data is kept.
#
# Unattended install: set LEADINTEL_NONINTERACTIVE=1 and optionally
# LEADINTEL_LLM_BASE_URL / LEADINTEL_LLM_API_KEY / LEADINTEL_LLM_MODEL.
# Every question then takes its default; LEADINTEL_NO_SHORTCUTS=1 skips launchers.
# ---------------------------------------------------------------------------
set -euo pipefail

TIER='__LEADINTEL_TIER__'
REPO='__LEADINTEL_REPO__'
REF='__LEADINTEL_REF__'
SITE='__LEADINTEL_SITE__'
MODE="$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]')"
UNATTENDED=0; [ "${LEADINTEL_NONINTERACTIVE:-}" = "1" ] && UNATTENDED=1
NO_SHORTCUTS=0; [ "${LEADINTEL_NO_SHORTCUTS:-}" = "1" ] && NO_SHORTCUTS=1

HAS_UPDATER=0; HAS_AGENCY=0
if [ "$TIER" = "pro" ] || [ "$TIER" = "agency" ]; then HAS_UPDATER=1; fi
if [ "$TIER" = "agency" ]; then HAS_AGENCY=1; fi

HOME_DIR="${LEADINTEL_HOME:-$HOME/LeadIntel}"
RUNTIME="$HOME_DIR/runtime"
APP="$HOME_DIR/app"
BACKUPS="$HOME_DIR/backups"
TMP="$HOME_DIR/tmp"
OS="$(uname -s)"

if [ -t 1 ]; then C_CYAN=$'\033[36m'; C_GREEN=$'\033[32m'; C_YELLOW=$'\033[33m'; C_RED=$'\033[31m'; C_OFF=$'\033[0m'
else C_CYAN=''; C_GREEN=''; C_YELLOW=''; C_RED=''; C_OFF=''; fi
say()  { printf '%s\n' "$*"; }
step() { printf '\n%s==> %s%s\n' "$C_CYAN" "$*" "$C_OFF"; }
ok()   { printf '    %s%s%s\n' "$C_GREEN" "$*" "$C_OFF"; }
warn() { printf '    %s%s%s\n' "$C_YELLOW" "$*" "$C_OFF"; }
die()  { printf '\n%sERROR: %s%s\n' "$C_RED" "$*" "$C_OFF" >&2; exit 1; }

# Prompts read from the terminal even if stdin is redirected.
TTY=/dev/tty
if [ "$UNATTENDED" = 0 ] && ! { : <"$TTY"; } 2>/dev/null; then die "Run this installer from a terminal: bash $0"; fi
ask() { # ask "question" "default" -> REPLY
  local q="$1" d="${2:-}"
  if [ "$UNATTENDED" = 1 ]; then REPLY="$d"; say "$q -> $d"; return 0; fi
  if [ -n "$d" ]; then printf '%s [%s]: ' "$q" "$d" >"$TTY"; else printf '%s: ' "$q" >"$TTY"; fi
  IFS= read -r REPLY <"$TTY" || REPLY=''
  REPLY="$(printf '%s' "$REPLY" | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
  [ -z "$REPLY" ] && REPLY="$d"
  return 0
}
ask_yes() { # ask_yes "question" y|n
  local hint='y/N'; [ "$2" = "y" ] && hint='Y/n'
  if [ "$UNATTENDED" = 1 ]; then say "$1 ($hint) -> $2"; [ "$2" = "y" ]; return; fi
  while true; do
    printf '%s (%s): ' "$1" "$hint" >"$TTY"
    local a; IFS= read -r a <"$TTY" || a=''
    case "$a" in
      '') [ "$2" = "y" ] && return 0 || return 1 ;;
      y|Y|yes|YES|Yes) return 0 ;;
      n|N|no|NO|No) return 1 ;;
    esac
  done
}
ask_secret() {
  printf '%s: ' "$1" >"$TTY"
  local old; old="$(stty -g <"$TTY" 2>/dev/null || true)"
  stty -echo <"$TTY" 2>/dev/null || true
  IFS= read -r REPLY <"$TTY" || REPLY=''
  [ -n "$old" ] && stty "$old" <"$TTY" 2>/dev/null || stty echo <"$TTY" 2>/dev/null || true
  printf '\n' >"$TTY"
  REPLY="$(printf '%s' "$REPLY" | tr -d '[:space:]')"
}

fetch() { # fetch URL DEST
  local i
  for i in 1 2 3; do
    if command -v curl >/dev/null 2>&1; then curl -fsSL --retry 2 -o "$2" "$1" && return 0
    elif command -v wget >/dev/null 2>&1; then wget -q -O "$2" "$1" && return 0
    else die "Neither curl nor wget is installed."; fi
    sleep 3
  done
  die "Could not download $1. Check your internet connection and try again."
}

# ---------------------------------------------------------------------------
printf '\n  Lead Intel installer\n  Plan: %s    Install folder: %s\n\n' "$TIER" "$HOME_DIR"
case "$TIER$REPO" in *__LEADINTEL*) die "This installer file is incomplete. Download it again from your purchase page." ;; esac
[ "$MODE" = "update" ] && [ "$HAS_UPDATER" = 0 ] && die "One-click updates are part of the Pro and Agency plans."
case "$OS" in Darwin|Linux) ;; *) die "Unsupported system: $OS. Use the Windows installer on Windows." ;; esac

IS_UPDATE=0
[ -f "$APP/.env" ] && IS_UPDATE=1 && say "An existing installation was found. It will be updated; your settings and data are kept."
mkdir -p "$HOME_DIR" "$RUNTIME" "$BACKUPS" "$TMP"

# --- 1. Node.js runtime --------------------------------------------------------
step "Setting up Node.js"
ARCH="$(uname -m)"
if [ "$OS" = "Darwin" ] && [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then ARCH=arm64; fi
case "$ARCH" in
  x86_64|amd64) NARCH=x64 ;;
  arm64|aarch64) NARCH=arm64 ;;
  *) die "Unsupported CPU: $ARCH" ;;
esac
# NPLAT names the download; NKEY is how nodejs.org/dist/index.json lists that build.
if [ "$OS" = "Darwin" ]; then NPLAT="darwin-$NARCH"; NKEY="osx-$NARCH-tar"; else NPLAT="linux-$NARCH"; NKEY="linux-$NARCH"; fi
NODE="$RUNTIME/node/bin/node"
NEED_NODE=1
if [ -x "$NODE" ]; then
  V="$("$NODE" -v 2>/dev/null || true)"
  MAJ="$(printf '%s' "$V" | sed -n 's/^v\([0-9]*\)\..*/\1/p')"; MIN="$(printf '%s' "$V" | sed -n 's/^v[0-9]*\.\([0-9]*\)\..*/\1/p')"
  if [ -n "$MAJ" ] && { [ "$MAJ" -gt 20 ] || { [ "$MAJ" -eq 20 ] && [ "$MIN" -ge 9 ]; }; }; then NEED_NODE=0; ok "Node.js $V already set up"; fi
fi
if [ "$NEED_NODE" = 1 ]; then
  fetch "https://nodejs.org/dist/index.json" "$TMP/node-index.json"
  # index.json lists newest first; take the first LTS release that has a build for this platform.
  NVER="$(tr '{' '\n' <"$TMP/node-index.json" | grep '"lts":"' | grep "\"$NKEY\"" | sed -n '1s/.*"version":"\(v[0-9.]*\)".*/\1/p' || true)"
  [ -n "$NVER" ] || die "Could not find a Node.js LTS build for $NPLAT."
  say "    Downloading Node.js $NVER ($NPLAT)..."
  fetch "https://nodejs.org/dist/$NVER/node-$NVER-$NPLAT.tar.gz" "$TMP/node.tar.gz"
  rm -rf "$RUNTIME/node" "$TMP/node-extract"; mkdir -p "$TMP/node-extract"
  tar -xzf "$TMP/node.tar.gz" -C "$TMP/node-extract"
  mv "$TMP/node-extract/node-$NVER-$NPLAT" "$RUNTIME/node"
  rm -rf "$TMP/node.tar.gz" "$TMP/node-extract" "$TMP/node-index.json"
  [ -x "$NODE" ] || die "Node.js download looks broken. Run the installer again."
  ok "Node.js $NVER ready"
fi
export PATH="$RUNTIME/node/bin:$PATH"

# --- 2. Download Lead Intel ------------------------------------------------------
step "Downloading Lead Intel"
rm -rf "$TMP/source-extract"; mkdir -p "$TMP/source-extract"
if [ -n "${LEADINTEL_SOURCE_TGZ:-}" ]; then cp "$LEADINTEL_SOURCE_TGZ" "$TMP/source.tar.gz"
else fetch "https://github.com/$REPO/archive/refs/heads/$REF.tar.gz" "$TMP/source.tar.gz"; fi
tar -xzf "$TMP/source.tar.gz" -C "$TMP/source-extract"
NEW_APP="$(find "$TMP/source-extract" -mindepth 1 -maxdepth 1 -type d | sed -n '1p' || true)"
[ -n "$NEW_APP" ] && [ -f "$NEW_APP/scripts/launch.mjs" ] || die "The downloaded Lead Intel package is not valid."
ok "Downloaded"

# Stop a running copy before replacing files.
LOCK="$APP/data/launcher.lock"
if [ -f "$LOCK" ]; then
  OLD_PID="$(sed -n 's/.*"pid":\([0-9]*\).*/\1/p' "$LOCK" || true)"
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
    warn "Lead Intel is running. Close its window (or press Ctrl+C in it), then press Enter."
    [ "$UNATTENDED" = 1 ] || { IFS= read -r _ <"$TTY" || true; }
    kill "$OLD_PID" 2>/dev/null || true
    sleep 2
  fi
fi

if [ "$IS_UPDATE" = 1 ]; then
  step "Backing up your data"
  BK="$BACKUPS/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BK"
  cp "$APP/.env" "$BK/"
  if [ -d "$APP/prisma/prisma" ]; then mkdir -p "$BK/database"; cp -R "$APP/prisma/prisma/." "$BK/database/"; fi
  ok "Backup saved to $BK"
  cp "$APP/.env" "$NEW_APP/.env"
  if [ -d "$APP/prisma/prisma" ]; then mkdir -p "$NEW_APP/prisma/prisma"; cp -R "$APP/prisma/prisma/." "$NEW_APP/prisma/prisma/"; fi
  if [ -d "$APP/data" ]; then mkdir -p "$NEW_APP/data"; cp -R "$APP/data/." "$NEW_APP/data/"; fi
fi

rm -rf "$HOME_DIR/app.old"
[ -d "$APP" ] && mv "$APP" "$HOME_DIR/app.old"
mv "$NEW_APP" "$APP"
rm -rf "$TMP/source.tar.gz" "$TMP/source-extract"

ENV_FILE="$APP/.env"
[ -f "$ENV_FILE" ] || cp "$APP/.env.example" "$ENV_FILE"
chmod 600 "$ENV_FILE"

# Node does the .env editing and API calls: no quoting surprises.
set_env() { # set_env KEY VALUE
  LI_FILE="$ENV_FILE" LI_KEY="$1" LI_VAL="$2" "$NODE" -e '
    const fs = require("fs");
    const { LI_FILE: f, LI_KEY: k, LI_VAL: v } = process.env;
    const line = k + "=" + JSON.stringify(v);
    let lines = fs.existsSync(f) ? fs.readFileSync(f, "utf8").split(/\r?\n/) : [];
    let found = false;
    lines = lines.map((l) => (new RegExp("^\\s*" + k + "\\s*=").test(l) ? ((found = true), line) : l));
    if (!found) { if (lines.length && lines[lines.length - 1] === "") lines.pop(); lines.push(line, ""); }
    fs.writeFileSync(f, lines.join("\n"));
  '
}
get_env() {
  LI_FILE="$ENV_FILE" LI_KEY="$1" "$NODE" -e '
    const fs = require("fs"); const { LI_FILE: f, LI_KEY: k } = process.env;
    const m = fs.readFileSync(f, "utf8").match(new RegExp("^\\s*" + k + "\\s*=\\s*\"?([^\"\\r\\n]*)\"?", "m"));
    process.stdout.write(m ? m[1].trim() : "");
  '
}

# --- 3. AI API key ---------------------------------------------------------------
test_llm() { # test_llm BASE KEY MODEL -> prints error, exit 0 if OK
  LI_BASE="$1" LI_KEY="$2" LI_MODEL="$3" "$NODE" -e '
    const { LI_BASE: b, LI_KEY: k, LI_MODEL: m } = process.env;
    const base = b.replace(/\/+$/, "");
    const headers = { Authorization: "Bearer " + k, "Content-Type": "application/json" };
    (async () => {
      try {
        const r = await fetch(base + "/chat/completions", { method: "POST", headers, signal: AbortSignal.timeout(60000),
          body: JSON.stringify({ model: m, messages: [{ role: "user", content: "Reply with OK" }] }) });
        if (r.ok) process.exit(0);
        console.log("HTTP " + r.status + ": " + (await r.text()).slice(0, 400));
        try {
          const lr = await fetch(base + "/models", { headers, signal: AbortSignal.timeout(30000) });
          if (lr.ok) {
            const ids = ((await lr.json()).data || []).map((x) => x.id).sort().slice(0, 30);
            if (ids.length) console.log("    Models this key can use (first 30):\n      " + ids.join("\n      "));
          }
        } catch {}
        process.exit(1);
      } catch (e) { console.log(String(e && e.message || e)); process.exit(1); }
    })();
  '
}

NEED_KEY=0
if [ "$IS_UPDATE" = 0 ] || [ -z "$(get_env LLM_API_KEY)" ]; then NEED_KEY=1; fi
if [ "$NEED_KEY" = 1 ] && [ "$UNATTENDED" = 1 ]; then
  step "Connect your AI API key"
  if [ -n "${LEADINTEL_LLM_API_KEY:-}" ]; then
    BASE="${LEADINTEL_LLM_BASE_URL:-https://api.openai.com/v1}"; MODEL="${LEADINTEL_LLM_MODEL:-gpt-4o-mini}"
    ERR="$(test_llm "$BASE" "$LEADINTEL_LLM_API_KEY" "$MODEL")" || die "The API key test failed: $ERR"
    set_env LLM_BASE_URL "$BASE"; set_env LLM_API_KEY "$LEADINTEL_LLM_API_KEY"; set_env LLM_MODEL "$MODEL"
    ok "Key works and is saved."
  else warn "No LEADINTEL_LLM_API_KEY given; AI features stay off."; fi
elif [ "$NEED_KEY" = 1 ]; then
  step "Connect your AI API key"
  say "    Lead Intel uses your own key for AI outreach drafts and demo websites."
  say "    Your key is stored only on this computer, in $ENV_FILE."
  say ""
  say "    1) OpenAI          (platform.openai.com/api-keys)"
  say "    2) OpenRouter      (openrouter.ai/keys)"
  say "    3) Google Gemini   (aistudio.google.com/apikey)"
  say "    4) Other OpenAI-compatible API"
  while true; do
    ask "    Choose a provider" "1"; CHOICE="$REPLY"; BASE=''; DEF_MODEL=''
    case "$CHOICE" in
      1) BASE='https://api.openai.com/v1'; DEF_MODEL='gpt-4o-mini' ;;
      2) BASE='https://openrouter.ai/api/v1'; DEF_MODEL='openai/gpt-4o-mini' ;;
      3) BASE='https://generativelanguage.googleapis.com/v1beta/openai'; DEF_MODEL='gemini-2.5-flash' ;;
      4) ask "    API base URL (for example https://host/v1)" ""; BASE="$REPLY" ;;
      *) warn "Type 1, 2, 3 or 4."; continue ;;
    esac
    [ -n "$BASE" ] || { warn "A base URL is required."; continue; }
    ask_secret "    Paste your API key (hidden)"; KEY="$REPLY"
    [ -n "$KEY" ] || { warn "No key entered."; continue; }
    ask "    Model" "$DEF_MODEL"; MODEL="$REPLY"
    [ -n "$MODEL" ] || { warn "A model name is required."; continue; }
    say "    Testing the key..."
    if ERR="$(test_llm "$BASE" "$KEY" "$MODEL")"; then
      set_env LLM_BASE_URL "$BASE"; set_env LLM_API_KEY "$KEY"; set_env LLM_MODEL "$MODEL"
      ok "Key works and is saved."
      break
    else
      warn "The test failed: $ERR"
      if ! ask_yes "    Try again?" y; then
        warn "Skipped. AI features stay off until you set LLM_API_KEY in $ENV_FILE and restart Lead Intel."
        break
      fi
    fi
  done
fi

# --- 4. Browser for scraping ----------------------------------------------------------
step "Finding a browser for scraping"
CHANNEL=''
if [ "$OS" = "Darwin" ]; then
  if [ -d "/Applications/Google Chrome.app" ] || [ -d "$HOME/Applications/Google Chrome.app" ]; then CHANNEL=chrome; ok "Using Google Chrome"
  elif [ -d "/Applications/Microsoft Edge.app" ]; then CHANNEL=msedge; ok "Using Microsoft Edge"; fi
else
  # Playwright's "chrome" channel looks for /opt/google/chrome/chrome.
  if [ -x /opt/google/chrome/chrome ]; then CHANNEL=chrome; ok "Using Google Chrome"
  elif [ -x /opt/microsoft/msedge/msedge ]; then CHANNEL=msedge; ok "Using Microsoft Edge"; fi
fi
[ -z "$CHANNEL" ] && say "    No Chrome or Edge found; a private Chromium will be downloaded."
set_env SCRAPER_CHANNEL "$CHANNEL"

# --- 5. Agency kit: demo-site publishing ------------------------------------------------
if [ "$HAS_AGENCY" = 1 ] && [ "$IS_UPDATE" = 0 ]; then
  step "Demo-site publishing (optional)"
  say "    Generated demo websites can be pushed to your own GitHub repo and served"
  say "    from a static host (GitHub Pages, Vercel, Netlify...). Needs Git installed"
  say "    and signed in to GitHub on this computer. You can skip this and keep demos local."
  if ask_yes "    Set it up now?" n; then
    if ! command -v git >/dev/null 2>&1; then warn "Git is not installed. Skipping; you can set it up later in $ENV_FILE."
    else
      ask "    Your demo repo URL (https://github.com/you/demo-sites.git)" ""; R_URL="$REPLY"
      ask "    Public URL where that repo is served (https://...)" ""; P_URL="$REPLY"
      ask "    PIN for the demo portal page" ""; PIN="$REPLY"
      if [ -n "$R_URL" ] && [ -n "$P_URL" ] && [ -n "$PIN" ]; then
        set_env GITHUB_DEMO_REPO_URL "$R_URL"; set_env DEMO_SITES_BASE_URL "$P_URL"; set_env DEMO_PORTAL_PASSWORD "$PIN"
        ok "Demo publishing configured."
      else warn "Missing values; skipped."; fi
    fi
  fi
fi

# --- 6. Install, database, build ------------------------------------------------------------
step "Installing (this takes a few minutes the first time)"
( cd "$APP" && "$NODE" scripts/launch.mjs --prepare ) || die "Setup failed. Details are above and in $APP/data/logs/app.log"
if [ -z "$CHANNEL" ]; then
  say "    Downloading Chromium for scraping..."
  ( cd "$APP" && "$NODE" node_modules/playwright/cli.js install chromium ) || die "Chromium download failed. Run the installer again."
  if [ "$OS" = "Linux" ]; then
    warn "On Linux, Chromium may need extra system libraries. If scraping fails, run once:"
    warn "  cd \"$APP\" && sudo \"$NODE\" node_modules/playwright/cli.js install-deps chromium"
  fi
fi
rm -rf "$HOME_DIR/app.old"
ok "Installed"

# --- 7. Launchers ------------------------------------------------------------------------------
step "Creating launchers"
START="$HOME_DIR/start.sh"
cat >"$START" <<'EOS'
#!/usr/bin/env bash
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR/app" || exit 1
exec "$DIR/runtime/node/bin/node" scripts/launch.mjs "$@"
EOS
chmod +x "$START"
cp "$0" "$HOME_DIR/installer.sh" 2>/dev/null && chmod +x "$HOME_DIR/installer.sh" || true

DESKTOP="$HOME/Desktop"
if [ "$NO_SHORTCUTS" = 1 ]; then
  ok "Skipped (LEADINTEL_NO_SHORTCUTS). Start with: $START"
elif [ "$OS" = "Darwin" ]; then
  mkdir -p "$DESKTOP"
  printf '#!/usr/bin/env bash\nexec "%s"\n' "$START" >"$DESKTOP/Lead Intel.command"
  chmod +x "$DESKTOP/Lead Intel.command"
  if [ "$HAS_UPDATER" = 1 ]; then
    printf '#!/usr/bin/env bash\nexec bash "%s" update\n' "$HOME_DIR/installer.sh" >"$DESKTOP/Update Lead Intel.command"
    chmod +x "$DESKTOP/Update Lead Intel.command"
  fi
  ok "Desktop launchers created (double-click 'Lead Intel')"
else
  APPS="$HOME/.local/share/applications"; mkdir -p "$APPS"
  TERM_LINE="Terminal=true"
  cat >"$APPS/lead-intel.desktop" <<EOD
[Desktop Entry]
Type=Application
Name=Lead Intel
Comment=Start Lead Intel
Exec="$START"
$TERM_LINE
Categories=Office;
EOD
  if [ "$HAS_UPDATER" = 1 ]; then
    cat >"$APPS/lead-intel-update.desktop" <<EOD
[Desktop Entry]
Type=Application
Name=Update Lead Intel
Comment=Update Lead Intel (keeps your data)
Exec=bash "$HOME_DIR/installer.sh" update
$TERM_LINE
Categories=Office;
EOD
  fi
  if [ -d "$DESKTOP" ]; then
    cp "$APPS/lead-intel.desktop" "$DESKTOP/" && chmod +x "$DESKTOP/lead-intel.desktop"
    command -v gio >/dev/null 2>&1 && gio set "$DESKTOP/lead-intel.desktop" metadata::trusted true 2>/dev/null || true
  fi
  ok "App menu entry created ('Lead Intel'). Or run: $START"
fi

if [ "$HAS_AGENCY" = 1 ] && [ "$MODE" != "update" ] && [ "$NO_SHORTCUTS" = 0 ]; then
  if [ "$OS" = "Darwin" ]; then
    PLIST="$HOME/Library/LaunchAgents/com.leadintel.app.plist"
    if [ -f "$PLIST" ]; then ok "Starts automatically when you log in"
    elif ask_yes "    Start Lead Intel automatically when you log in?" y; then
      mkdir -p "$HOME/Library/LaunchAgents"
      cat >"$PLIST" <<EOP
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.leadintel.app</string>
  <key>ProgramArguments</key><array><string>$START</string><string>--no-open</string></array>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$HOME_DIR/autostart.log</string>
  <key>StandardErrorPath</key><string>$HOME_DIR/autostart.log</string>
</dict></plist>
EOP
      ok "Will start automatically when you log in"
    fi
  else
    AUTO="$HOME/.config/autostart/lead-intel.desktop"
    if [ -f "$AUTO" ]; then ok "Starts automatically when you log in"
    elif ask_yes "    Start Lead Intel automatically when you log in?" y; then
      mkdir -p "$HOME/.config/autostart"
      printf '[Desktop Entry]\nType=Application\nName=Lead Intel\nExec="%s" --no-open\nTerminal=false\nX-GNOME-Autostart-enabled=true\n' "$START" >"$AUTO"
      ok "Will start automatically when you log in"
    fi
  fi
fi

# --- Done ---------------------------------------------------------------------------------------
printf '\n  %sLead Intel is installed.%s\n' "$C_GREEN" "$C_OFF"
if [ "$OS" = "Darwin" ]; then say "  Start it any time by double-clicking 'Lead Intel' on your Desktop."
else say "  Start it from your app menu ('Lead Intel') or run: $START"; fi
say "  Settings: $ENV_FILE"
[ "$HAS_UPDATER" = 1 ] && say "  Update later with 'Update Lead Intel'."
say ""
if [ "$UNATTENDED" = 0 ] && ask_yes "Start Lead Intel now?" y; then exec "$START"; fi
exit 0
