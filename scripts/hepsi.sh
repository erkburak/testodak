#!/bin/bash
# Gerçek PDF setini paralel dener. Ek argümanlar motor-dene.ts'e geçer.
mkdir -p test-output/log
for f in tests/gercek-pdf/*; do n=$(basename "$f"); npx tsx scripts/motor-dene.ts "$f" "$@" > "test-output/log/$n.txt" 2>&1 & done; wait; cat test-output/log/*.txt
