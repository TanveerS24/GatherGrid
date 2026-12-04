#!/usr/bin/env bash
set -euo pipefail

# Restore a mongodump directory to MongoDB Atlas using mongorestore.
# Usage:
#   MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/gathergrid" ./scripts/import-atlas.sh

if [ -z "${MONGODB_URI:-}" ]; then
  echo "Error: MONGODB_URI environment variable is required." >&2
  exit 1
fi

DUMP_DIR="${DUMP_DIR:-./.tmp-mongodump/gathergrid}"

if ! command -v mongorestore >/dev/null 2>&1; then
  echo "Error: mongorestore is not installed. Install MongoDB Database Tools first." >&2
  exit 1
fi

if [ ! -d "${DUMP_DIR}" ]; then
  echo "Error: Dump directory '${DUMP_DIR}' does not exist. Run ./scripts/export-local.sh first." >&2
  exit 1
fi

echo "Restoring ${DUMP_DIR} to Atlas..."
mongorestore --uri="${MONGODB_URI}" --drop "${DUMP_DIR}"
echo "Restore complete."
