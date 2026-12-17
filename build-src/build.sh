#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out="../gongshiji-app/app/src/main/assets/index.html"
mkdir -p "$(dirname "$out")"
trap 'rm -f "$out.tmp" ../keypad.js.tmp' EXIT
cat 14-header.js 08a-lex.js 08b-pinyin.js 14-keypad.js 14-keypad-ui.js 14b-keypad-boot.js > ../keypad.js.tmp
mv ../keypad.js.tmp ../keypad.js
cat 01-head.html 02-css-calendar.css 03-css-details.css 04-css-settings.css 05-css-dialogs.css 06b-css-extra.css 06-body.html 06-expense.html 06-tail.html 06-echarts.html 06-script.html 07-core.js 07b-sfx.js 08-holiday.js 09-calc.js 10-render-calendar.js 11-render-details.js 12-render-settings.js 13-editor.js 15-dialogs.js 15b-reminders.js 15c-cycle.js 16-events.js ../keypad.js 17-tail.html > "$out.tmp"
mv "$out.tmp" "$out"
