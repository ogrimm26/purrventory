"""Turn `expo export --platform web` output (dist/) into a hostable preview (dist-preview/).

The preview host reserves path segments starting with "_" and dislikes "[", "]" and "+",
so this copies dist/ while renaming such segments and rewriting every reference to them
in the HTML and JS. It also adds a search description meta tag, and prints the file list
(served path -> local path) as JSON for publishing.

Usage: npm run build:web && python3 scripts/prepare_preview.py
"""
import json
import os
import re
import shutil

SRC, OUT = "dist", "dist-preview"
DESC = (
    "Purrventory is a cute household food inventory with hand-drawn kawaii cats. "
    "Add groceries and leftovers, see where each item lives in the kitchen, and get "
    "nudged by cat moods before things expire. It keeps a shopping list, puts a whole shop away in one go and "
    "suggests what to cook first. A pantry and fridge tracker app preview."
)


def clean(seg: str) -> str:
    seg = seg.replace("[", "").replace("]", "").replace("+", "p-")
    return re.sub(r"^_+", "u", seg) if seg.startswith("_") else seg


shutil.rmtree(OUT, ignore_errors=True)
mapping = {}  # old served path -> new served path
for root, _, names in os.walk(SRC):
    for n in names:
        rel = os.path.relpath(os.path.join(root, n), SRC).replace(os.sep, "/")
        # the preview isn't put on a home screen, and has no offline copy
        if rel in ("metadata.json", "manifest.webmanifest", "sw.js") or rel.startswith("icons/"):
            continue
        new = "/".join(clean(s) for s in rel.split("/"))
        mapping[rel] = new
        os.makedirs(os.path.dirname(os.path.join(OUT, new)) or OUT, exist_ok=True)
        shutil.copyfile(os.path.join(SRC, rel), os.path.join(OUT, new))

PATCHES = [
    ("url:location.origin+location.pathname}", "url:document.baseURI}"),
    (",window.location.href)),s.addEventListener('message'", ",document.baseURI)),s.addEventListener('message'"),
]
applied = set()

# Rewrite references, longest first so nested paths win.
pairs = sorted(((o, n) for o, n in mapping.items() if o != n), key=lambda p: -len(p[0]))
dir_pairs = [("/_expo/", "/uexpo/"), ("_expo/static", "uexpo/static")]
for new in mapping.values():
    if not new.endswith((".js", ".html")):
        continue
    p = os.path.join(OUT, new)
    text = open(p, encoding="utf-8").read()
    for o, n in pairs:
        text = text.replace(o, n)
        # bundles also refer to chunk file names on their own
        ob, nb = o.rsplit("/", 1)[-1], n.rsplit("/", 1)[-1]
        if ob != nb and ob.endswith(".js"):
            text = text.replace(ob, nb)
    for o, n in dir_pairs:
        text = text.replace(o, n)
    # The host serves the page under a sub-path, so make root-absolute URLs relative.
    if "/worker-" in "/" + new.rsplit("/", 1)[-1]:
        # inside the worker, relative URLs resolve against the worker script itself
        text = text.replace('"/assets/', '"../../../../assets/')
    else:
        # elsewhere they resolve against the <base> pinned in index.html
        text = text.replace('"/uexpo/', '"uexpo/').replace('"/assets/', '"assets/')
    # Expo resolves chunks and the SQLite worker against the *current* location, which the
    # router changes with pushState; resolve them against the pinned <base> instead.
    for o, n in PATCHES:
        if o in text:
            text = text.replace(o, n)
            applied.add(o)
    if new == "index.html":
        text = re.sub(r"\s*<!-- home screen.*?<!-- /home screen -->", "", text, flags=re.S)
        text = text.replace('href="/favicon.ico"', 'href="favicon.ico"')
        base = (
            "<script>(function(){var b=document.createElement('base');"
            "b.href=location.href.replace(/[?#].*$/,'').replace(/[^/]*$/,'');"
            "document.head.insertBefore(b,document.head.firstChild);})();</script>"
        )
        if "createElement('base')" not in text:
            text = text.replace("<head>", "<head>\n    " + base, 1)
    if new == "index.html" and 'name="claude:search"' not in text:
        text = re.sub(r"(<title>.*?</title>)", r'\1\n    <meta name="claude:search" content="%s" />' % DESC, text, count=1)
    open(p, "w", encoding="utf-8").write(text)

# Sanity: nothing left pointing at the old names.
left = []
for new in mapping.values():
    if new.endswith((".js", ".html")):
        t = open(os.path.join(OUT, new), encoding="utf-8").read()
        if "/_expo/" in t or "_expo/static" in t or '"/uexpo/' in t or '"/assets/' in t:
            left.append(new)
assert not left, f"stale references in {left}"
missing = [o for o, _ in PATCHES if o not in applied]
assert not missing, f"Expo's bundle changed shape; update PATCHES: {missing}"

# Short paths for the cat sprites (k/<coat>/<name>.png): 414 files, and a publish call lists every path.
js = [n for n in mapping.values() if n.endswith(".js")]
src = {n: open(os.path.join(OUT, n), encoding="utf-8").read() for n in js}
for old in [n for n in list(mapping.values()) if n.startswith("assets/assets/cats/")]:
    coat, fname = old.split("/")[3], old.split("/")[4]
    new = f"k/{coat}/{fname.split('.')[0]}.png"
    os.makedirs(os.path.join(OUT, "k", coat), exist_ok=True)
    os.replace(os.path.join(OUT, old), os.path.join(OUT, new))
    for n in src:
        src[n] = src[n].replace(old, new)
    mapping = {k: (new if v == old else v) for k, v in mapping.items()}
for n, t in src.items():
    open(os.path.join(OUT, n), "w", encoding="utf-8").write(t)

files = [{"as": n, "path": os.path.abspath(os.path.join(OUT, n))} for n in sorted(mapping.values())]
print(json.dumps(files))
