#!/usr/bin/env bash
set -euo pipefail

repository_root="$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
pinned_version="$(tr -d '[:space:]' < "$repository_root/.nvmrc")"

nvm_dir="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$nvm_dir/nvm.sh" ]]; then
  # shellcheck source=/dev/null
  source "$nvm_dir/nvm.sh"
  nvm use --silent "$pinned_version" >/dev/null
fi

cd "$repository_root"
exec npm run dev:ibkr
