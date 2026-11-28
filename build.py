#!/usr/bin/env python3
# SPDX-License-Identifier: MIT | Copyright (c) 2026 Christian Lange | https://github.com/youri80/icom-m330-simulator
"""Baut aus den Einzeldateien eine portable Single-File-Version."""
import pathlib, re, sys

root = pathlib.Path(__file__).parent
html = (root / "index.html").read_text(encoding="utf-8")

css = (root / "assets/app.css").read_text(encoding="utf-8")
js_files = ["assets/data.js", "assets/audio.js", "assets/radio.js", "assets/ui.js"]
js = "\n".join((root / f).read_text(encoding="utf-8") for f in js_files)

html = html.replace('<link rel="stylesheet" href="assets/app.css">',
                    "<style>\n" + css + "\n</style>")
for f in js_files:
    html = html.replace(f'<script src="{f}"></script>', "")
html = html.replace('<script id="init">', "<script>\n" + js + "\n</script>\n<script id=\"init\">")

out = root / "dist/icom-m330ge-simulator.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")

# Zweitkopie für GitHub Pages (Quelle: main /docs)
docs = root / "docs"
docs.mkdir(exist_ok=True)
(docs / "index.html").write_text(html, encoding="utf-8")

print(f"{out}  ({len(html)/1024:.1f} kB)")
print(f"{docs / 'index.html'}")
