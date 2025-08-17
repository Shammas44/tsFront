#!/bin/bash

VERSION=$(grep '"version"' package.json | sed -E 's/[^0-9]*([0-9]+\.[0-9]+\.[0-9]+).*/\1/')
FILES=$(find  src/environments -type f ! -name '*.sample.ts')
sed -i '' "s/version: '.*'/version: '$VERSION'/" $FILES
