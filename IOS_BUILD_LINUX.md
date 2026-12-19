# Build & Sideload Sonora Music `.ipa` from Linux

Apple's Xcode only runs on macOS, so Linux cannot compile an `.ipa` directly. Everything needed to build the `.ipa` on GitHub's cloud **macOS** runners and download it straight to Linux is already included in this repo.

## Files Included
- `capacitor.config.json` — native iOS wrapper config (`app.sonora.music`, dark theme, `capacitor://` scheme)
- `.github/workflows/build-ios-ipa.yml` — cloud **macOS** build that bundles the app, adds background audio + `sonoramusic://` URL scheme + 1024×1024 app icon, and outputs `Sonora-Music-unsigned.ipa`
- `scripts/build-ipa-linux.sh` — one-command Linux script to push, trigger the build, wait, and download the `.ipa`
- `src/lib/api.ts` & `src/lib/downloads.ts` — automatically read `VITE_API_BASE_URL` so the packaged `.ipa` connects to your live Sonora Music backend
- `server.ts` — allows CORS from `capacitor://localhost` so the `.ipa` can fetch charts, search, recommendations, lyrics, radio, and downloads

---

## Step 1: Push to GitHub
Push this project to a GitHub repository (public or private):

```bash
git init
git add .
git commit -m "Initial Sonora Music + iOS IPA build kit"
git branch -M main
git remote add origin https://github.com/<YOUR_USER>/<YOUR_REPO>.git
git push -u origin main
```

---

## Step 2: Build the `.ipa` from Linux

### Option A — One-command script (requires `gh` CLI)
Install GitHub CLI:
- **Ubuntu/Debian**: `sudo apt install gh`
- **Arch**: `sudo pacman -S github-cli`
- **Fedora**: `sudo dnf install gh`

Log in and run:
```bash
gh auth login
chmod +x scripts/build-ipa-linux.sh
./scripts/build-ipa-linux.sh
```

To point the `.ipa` at a custom backend URL:
```bash
./scripts/build-ipa-linux.sh --api-url https://your-backend-url.example.com
```

When it finishes, your file is saved at:
```
dist-ipa/Sonora-Music-unsigned.ipa
```

### Option B — GitHub website (no `gh` CLI needed)
1. Open your GitHub repo → **Actions** tab.
2. Select **Build iOS IPA** → **Run workflow**.
3. (Optional) Override `api_base_url` if you self-host the backend.
4. Wait ~4–6 minutes, open the finished run, and download **`Sonora-Music-unsigned-ipa`**.

---

## Step 3: Sideload the `.ipa` onto iPhone/iPad from Linux

### Recommended: **SideStore** (wireless refresh, no PC needed after setup)
1. Install **SideStore** on your iPhone/iPad using Linux **AltServer-Linux** + **anisette** / `iloader`.
2. Copy `Sonora-Music-unsigned.ipa` to your iPhone/iPad (LocalSend, Syncthing, iCloud Drive, or USB).
3. Open **SideStore** → **My Apps** → **+** → pick `Sonora-Music-unsigned.ipa`.
4. Free Apple IDs require refreshing every 7 days (SideStore handles this over Wi-Fi + WireGuard VPN). Paid Apple Developer accounts ($99/yr) last 1 year.

### Alternative: **AltServer-Linux** (USB / Wi-Fi)
Install [AltServer-Linux](https://github.com/NyaMisty/AltServer-Linux) and run:
```bash
AltServer -u <DEVICE_UDID> -a <APPLE_ID> -p <APP_SPECIFIC_PASSWORD> dist-ipa/Sonora-Music-unsigned.ipa
```

### Alternative: **pymobiledevice3** / **Sideloadly** (if running Wine/VM) or **TrollStore** (on supported iOS versions)
`Sonora-Music-unsigned.ipa` is clean and unsigned so TrollStore, SideStore, Feather, ESign, and AltServer can all sign/install it directly.

---

## Step 4: Native Siri Shortcuts URL Scheme
The `.ipa` registers `sonoramusic://` (in addition to web links), so you can trigger actions right in Apple Shortcuts:
- `sonoramusic://?action=play-discovery`
- `sonoramusic://?action=play-favorites&shuffle=1`
- `sonoramusic://?action=play-downloaded`
- `sonoramusic://?action=play-radio`
- `sonoramusic://?siri=play%20SZA`

*(Note: Deep link opening works inside the native app; full native Swift `AppIntents` still require adding Swift code inside Xcode on macOS.)*

---

## Note on Hosting the Backend
The `.ipa` bundles the frontend (`dist/`), while Apple Music charts, search, recommendations, lyrics, and download proxying run on the hosted `server.ts`. By default the workflow uses:
```
https://ais-pre-xyqx53emp3fgixc2jr4y74-709330216535.asia-northeast1.run.app
```
If you ever deploy `server.ts` elsewhere, pass `--api-url` or set a GitHub repo variable named `VITE_API_BASE_URL`.
