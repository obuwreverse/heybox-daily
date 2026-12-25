#!/usr/bin/env sh
set -e
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
APP=$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)
NODE="${NODE_BIN:-${PREFIX:-/data/data/com.termux/files/usr}/bin/node}"
[ -x "$NODE" ] || NODE=$(command -v node)

cd "$APP"
if [ -f .env ]; then set -a; . ./.env; set +a; fi
exec "$NODE" "$SCRIPT_DIR/run-locked.mjs"
