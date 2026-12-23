grep -hE '^##' test-output/log4/*; for f in test-output/log4/*; do echo "$(basename $f): $(grep -oE '[0-9]+:[0-9]+\[[^ ]*' $f | grep -vE '\[(ABCD)?\|.\|0.9' | tr '\n' ' ')"; done
