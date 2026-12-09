#!/bin/sh
# Builds the app and places the static site in both /docs and the repository root,
# so GitHub Pages works with either folder setting.
set -e
npm run build
mv dist/app.html dist/index.html
rm -rf docs assets index.html vite.svg
mkdir docs
cp -r dist/. docs/
cp -r dist/. ./
touch docs/.nojekyll .nojekyll
