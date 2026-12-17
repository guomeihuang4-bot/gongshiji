#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
java com.sun.tools.javac.Main -encoding UTF-8 -d "$out" gongshiji-app/app/src/main/java/com/dsha/gongshiji/ReminderPlan.java tests/ReminderPlanTest.java
java -cp "$out" com.dsha.gongshiji.ReminderPlanTest
