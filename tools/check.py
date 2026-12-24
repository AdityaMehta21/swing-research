#!/usr/bin/env python3
"""Run before every push:  python3 tools/check.py   It catches common mistakes; it is not legal review."""
import datetime as dt, json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
errors = []
src = (root / "data/studies.js").read_text(encoding="utf-8")
try:
    studies = json.loads(src[src.index("window.STUDIES =") + 16:].strip().rstrip(";"))
except ValueError as e:
    sys.exit(f"data/studies.js is not valid JSON after 'window.STUDIES =': {e}")
words = re.compile(r"\b(buy|sell|target|accumulate|multibagger|guaranteed|profit|returns?|accuracy|upside)\b", re.I)
for s in studies:
    name = s.get("slug", "?")
    n = len(s["candles"])
    if not s.get("illustrative") and (dt.date.today() - max(dt.date.fromisoformat(c[0]) for c in s["candles"])).days <= 30:
        errors.append(f"{name}: has prices from the last 30 days. Do not commit it yet.")
    if any(not 0 <= x["index"] < n for x in s["notes"]):
        errors.append(f"{name}: a note index is outside the candle list.")
    text = " ".join([s["title"], s["wrongIf"], s["lesson"]] + [x["title"] + " " + x["text"] for x in s["notes"]] + [l["label"] for l in s.get("levels", [])])
    hits = sorted({m.lower() for m in words.findall(text)})
    if hits:
        errors.append(f"{name}: review the wording {hits}. It can read as advice or a performance claim.")
for f in list(root.rglob("*.js")) + list(root.rglob("*.html")):
    if "vendor" in f.parts:
        continue
    t = f.read_text(encoding="utf-8")
    if re.search(r"sb_secret_[A-Za-z0-9_-]{10}", t) or re.search(r"eyJ[\w-]+\.[\w-]*cm9sZSI6InNlcnZpY2Vfcm9sZSI[\w-]*\.", t):
        errors.append(f"{f.name}: contains a SECRET database key. Remove it and rotate the key.")
for pat in ("*.csv", "backup-*.json"):
    errors += [f"{p.name}: private data file inside the site folder. Move it out." for p in root.rglob(pat)]
print("\n".join(errors) if errors else "All checks passed.")
sys.exit(1 if errors else 0)
