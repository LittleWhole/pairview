#!/bin/sh
export ELECTRON_OZONE_PLATFORM_HINT=auto
exec zypak-wrapper /app/lib/electron/electron /app/share/pairview "$@"
