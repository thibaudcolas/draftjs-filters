#!/usr/bin/env bash

if [ -n "$JS_STAGED" ];
then
  pnpm exec vp lint $JS_STAGED
fi
