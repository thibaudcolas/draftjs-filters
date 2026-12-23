#!/usr/bin/env bash

set -e

if [ -n "$JS_STAGED" ] || [ -n "$SNAPSHOT_STAGED" ];
then
  DRAFTJS_VERSION=0.10 pnpm test
  DRAFTJS_VERSION=0.11 pnpm test
fi
