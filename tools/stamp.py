#!/usr/bin/env python3
"""Re-date the line at the bottom of the front page, "Last pressure-washed on ...".

The site has no server, so the date is set when a change is published: run this
before every publish that changes anything on the site, then publish index.html
along with the change. The date is today's date in New York.

    python3 tools/stamp.py               # today
    python3 tools/stamp.py 2026-12-24    # a given day
"""
import datetime, pathlib, re, sys, zoneinfo

MONTHS = ('January February March April May June July August September October '
          'November December').split()
site = pathlib.Path(__file__).resolve().parent.parent
day = (datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1
       else datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).date())
page = site / 'index.html'
html = page.read_text(encoding='utf-8')
stamp = re.compile(r'(<p class="stamp">.*?<time datetime=")[^"]*(">)[^<]*(</time>)', re.S)
new, found = stamp.subn(lambda m: f'{m[1]}{day.isoformat()}{m[2]}{day.day} {MONTHS[day.month - 1]} {day.year}{m[3]}', html)
if found != 1:
    sys.exit('stamp.py: could not find the stamp in index.html')
if new != html:
    page.write_text(new, encoding='utf-8')
print(f'Last pressure-washed on {day.day} {MONTHS[day.month - 1]} {day.year}.')
