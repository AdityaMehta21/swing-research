#!/usr/bin/env python3
"""Private trade journal summary. For your own review, never for publishing.
Keep the CSV OUTSIDE this website folder.
Columns: entry_date,exit_date,symbol,direction,entry,stop,exit,qty,costs,reason,mistake
Usage:  python3 tools/journal.py ~/trading/journal.csv"""
import csv, sys
if len(sys.argv) != 2:
    sys.exit(__doc__)
rows = []
with open(sys.argv[1], newline="", encoding="utf-8-sig") as f:
    for r in csv.DictReader(f):
        if not r["exit"].strip():
            continue  # still open
        entry, stop, exit_, qty = (float(r[k]) for k in ("entry", "stop", "exit", "qty"))
        side = -1 if r["direction"].strip().lower() == "short" else 1
        risk = abs(entry - stop) * qty
        net = side * (exit_ - entry) * qty - float(r["costs"] or 0)
        rows.append((r["exit_date"], net, net / risk if risk else 0.0))
if not rows:
    sys.exit("No closed trades yet.")
rows.sort()  # use YYYY-MM-DD dates
wins = [x for _, _, x in rows if x > 0]
losses = [x for _, _, x in rows if x <= 0]
peak = total = worst = 0.0
for _, _, x in rows:
    total += x
    peak = max(peak, total)
    worst = max(worst, peak - total)
avg = lambda a: sum(a) / len(a) if a else 0.0
print(f"Closed trades      {len(rows)}")
print(f"Winners            {len(wins) / len(rows):.0%}")
print(f"Average win / loss {avg(wins):+.2f}R / {avg(losses):+.2f}R")
print(f"Expectancy         {total / len(rows):+.2f}R per trade")
print(f"Worst drawdown     {worst:.2f}R")
print(f"Net after costs    {sum(n for _, n, _ in rows):,.2f}")
