#!/bin/sh
# For a Linux cron/1Panel job running as the unprivileged site owner.
set -eu
umask 022
if [ "$#" -ne 1 ] || [ ! -f "$1/current.json" ]; then
    echo "Usage: $0 /absolute/path/to/deployed/ipa (deploy the new website first)" >&2
    exit 2
fi
if [ "$(id -u)" = 0 ]; then
    echo "Run as the site owner. This task runs build code from the IPA TTS repository." >&2
    exit 2
fi
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
export IPA_TTS_CACHE="${IPA_TTS_CACHE:-$HOME/.cache/mcpdict-ipa-tts}"
mkdir -p "$IPA_TTS_CACHE"
exec flock -n "$IPA_TTS_CACHE/update.lock" timeout 15m python3 "$here/build-ipa.py" --output "$1"
