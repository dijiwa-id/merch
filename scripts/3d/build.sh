#!/bin/sh
# Build models, four at a time. Usage: PYTHON=<python with bpy 4.5> scripts/3d/build.sh [key ...]
cd "$(dirname "$0")/../.." || exit 1
[ $# -gt 0 ] || set -- tumbler mug coaster tote hardbox notebook lanyard card clicker tee cap pouch keychain neckpillow elephant bottle candle diffuser serut towel sajadah board wallet fan mirror stand vanity pen usb strap woodtag greeting jar cup coffeebag soap stamp slice mailer crystal deskpad idholder napkin polo pin hangtag
printf '%s\n' "$@" | xargs -P4 -n1 "${PYTHON:-python3}" scripts/3d/models.py 2>&1 | grep -vE '^[0-9:. |]+INFO|INFO:|^$'
