#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! curl -fsS http://localhost:5184/api/status 2>/dev/null | grep -q '"storyloom":true'; then
  if [[ ! -d node_modules ]]; then
    npm ci
  fi
  launchctl submit -l live.polecat.storyloom -- "$(command -v node)" "$PWD/serve.js"
  for attempt in {1..30}; do
    if curl -fsS http://localhost:5184/api/status 2>/dev/null | grep -q '"storyloom":true'; then
      break
    fi
    sleep .2
  done
fi
if curl -fsS http://localhost:5184/api/status | grep -q '"storyloom":true'; then
  open http://localhost:5184/
else
  echo "Storyloom could not start. Check port 5184 and run npm start here for details."
  exit 1
fi
