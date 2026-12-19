#!/usr/bin/env bash
set -euo pipefail

# Trigger the GitHub Actions macOS workflow from Linux and download the built .ipa
DEFAULT_API_URL="https://ais-pre-xyqx53emp3fgixc2jr4y74-709330216535.asia-northeast1.run.app"
API_URL="${VITE_API_BASE_URL:-$DEFAULT_API_URL}"
WORKFLOW_FILE="build-ios-ipa.yml"
ARTIFACT_NAME="Sonora-Music-unsigned-ipa"

if [[ "${1:-}" == "--api-url" && -n "${2:-}" ]]; then
  API_URL="$2"
fi

echo "==> Sonora Music Linux -> iOS .ipa Builder"
echo "    Backend API URL: $API_URL"

if ! command -v gh >/dev/null 2>&1; then
  echo ""
  echo "ERROR: GitHub CLI ('gh') is not installed."
  echo "Install it on Linux:"
  echo "  Debian/Ubuntu: sudo apt install gh"
  echo "  Arch:          sudo pacman -S github-cli"
  echo "  Fedora:        sudo dnf install gh"
  echo "Then run: gh auth login"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "You are not logged in to GitHub CLI. Running 'gh auth login'..."
  gh auth login
fi

if [ ! -f ".github/workflows/$WORKFLOW_FILE" ]; then
  echo "ERROR: Missing .github/workflows/$WORKFLOW_FILE (run this script from the repo root)."
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
echo "==> Ensuring latest code is pushed to origin/$BRANCH..."
git push origin "$BRANCH"

echo "==> Triggering macOS cloud build..."
gh workflow run "$WORKFLOW_FILE" --ref "$BRANCH" -f api_base_url="$API_URL"

sleep 5
RUN_ID="$(gh run list --workflow="$WORKFLOW_FILE" --branch="$BRANCH" --limit=1 --json databaseId --jq '.[0].databaseId')"
if [ -z "$RUN_ID" ]; then
  echo "Workflow started. Check progress with: gh run list --workflow=$WORKFLOW_FILE"
  exit 0
fi

echo "==> Watching workflow run #$RUN_ID (Ctrl+C to stop watching)..."
gh run watch "$RUN_ID" --exit-status

mkdir -p dist-ipa
echo "==> Downloading $ARTIFACT_NAME into ./dist-ipa ..."
gh run download "$RUN_ID" --name "$ARTIFACT_NAME" --dir dist-ipa

echo ""
echo "DONE! Your .ipa is ready:"
ls -lh dist-ipa/*.ipa
echo ""
echo "Next: sideload it from Linux using SideStore or AltServer-Linux."
