#!/usr/bin/env bash
# Fails unless what's staged is only what `changeset version` does: changesets used up, changelogs, and versions. The
# release works out the versions where dependencies run, without a token that can write; whoever commits them, with one,
# runs none and takes nothing else from there.
set -euo pipefail

refuse() {
  echo "Not a version bump: $1" >&2
  exit 1
}

while IFS=$'\t' read -r status path; do
  case "$status $path" in
    'D .changeset/README.md') refuse "$status $path" ;;
    'D .changeset/'*.md | [AM]' '*/CHANGELOG.md | 'M '*/package.json) ;;
    *) refuse "$status $path" ;;
  esac
done < <(git diff --cached --no-renames --name-status)

# Ordinary files, and as they were.
modes=$(git diff --cached --no-renames --summary | grep -vE '^ (create|delete) mode 100644 ' || true)
[ -z "$modes" ] || refuse "$modes"

lines=$(git diff --cached --no-renames --unified=0 -- '*package.json' | grep -E '^[-+]' | grep -vE '^(---|\+\+\+) ' |
  grep -vxE '[-+]  "version": "[0-9]+\.[0-9]+\.[0-9]+",' || true)
[ -z "$lines" ] || refuse "$lines"
