#!/bin/sh
# Writes config.js from the SCRIPT_URL environment variable (set in Coolify).
set -e
if [ -n "$SCRIPT_URL" ]; then
  ESCAPED=$(printf '%s' "$SCRIPT_URL" | sed 's/\\/\\\\/g; s/"/\\"/g')
  printf 'window.SITE_CONFIG = { SCRIPT_URL: "%s" };\n' "$ESCAPED" > /usr/share/nginx/html/config.js
  echo "config.js: SCRIPT_URL set"
else
  echo "config.js: SCRIPT_URL empty, form runs in demo mode"
fi
