#!/usr/bin/env bash
# Rebuild and restart the local production server (systemd unit "listudy").
# Usage: ./scripts/prod/deploy.sh   (from the repository root)
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."

source /home/cravelo/.asdf/asdf.sh
source scripts/prod/env.sh

mix deps.get --only prod
mix compile
npm run deploy --prefix ./assets
mix phx.digest
mix ecto.migrate

sudo systemctl restart listudy
for ((attempt = 0; attempt < 60; attempt++)); do
    if curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/en"; then
        echo "Listudy is up on port ${PORT} (MIX_ENV=${MIX_ENV})."
        exit 0
    fi
    sleep 1
done
echo "Listudy did not answer. Check: journalctl -u listudy -n 100" >&2
exit 1
