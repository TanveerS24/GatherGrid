#!/usr/bin/env bash
set -euo pipefail

# Export local Docker MongoDB database using mongodump.
# Usage:
#   LOCAL_MONGODB_URI="mongodb://localhost:27017/gathergrid" ./scripts/export-local.sh

LOCAL_MONGODB_URI="${LOCAL_MONGODB_URI:-mongodb://localhost:27017/gathergrid}"
DUMP_DIR="${DUMP_DIR:-./.tmp-mongodump}"

if ! command -v mongodump >/dev/null 2>&1; then
  echo "Error: mongodump is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

echo "Exporting local MongoDB to ${DUMP_DIR}..."
mongodump --uri="${LOCAL_MONGODB_URI}" --out="${DUMP_DIR}"
echo "Export complete: ${DUMP_DIR}"
