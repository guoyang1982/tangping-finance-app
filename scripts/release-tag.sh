#!/usr/bin/env bash
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: $0 <version>"
  echo "Example: $0 1.0.0"
  exit 1
fi

VERSION="$1"

if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Version must be semantic version format, e.g. 1.2.3"
  exit 1
fi

echo "Updating package version to $VERSION ..."
npm version "$VERSION" --no-git-tag-version

echo "Creating release commit and tag ..."
git add package.json package-lock.json
git commit -m "release: v$VERSION"
git tag "v$VERSION"

echo "Done. Push with:"
echo "  git push origin HEAD --tags"
