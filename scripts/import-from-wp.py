#!/usr/bin/env python3
"""One-time importer: rendered WordPress pages -> Astro sources.

usage: python3 -I scripts/import-from-wp.py [--refetch]

Reads every published page from the WordPress REST API, keeps the rendered
HTML in .import-cache/, and writes:
  src/data/pages.json         per-page head metadata, body class, stylesheets
  src/content/<slug>.html     the inner HTML of <main id="main">
  src/components/_header.html / _footer.html   shared chrome (identical on all pages)
  public/wp-content/...       theme CSS/JS/images at their original URLs
  public/assets/wp-base.css   the inline <style> blocks WordPress printed in <head>
  public/sitemap.xml, public/robots.txt
"""
import hashlib, json, os, re, subprocess, sys, time

ORIGIN = "https://drjonybarbosa.com.br"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, ".import-cache")
REFETCH = "--refetch" in sys.argv


def fetch(url, binary=False):
    key = hashlib.md5(url.encode()).hexdigest()
    fn = os.path.join(CACHE, key)
    if REFETCH or not os.path.exists(fn):
        os.makedirs(CACHE, exist_ok=True)
        r = subprocess.run(["curl", "-s", "-A", UA, "-o", fn, "-w", "%{http_code}", url], capture_output=True, text=True)
        if r.stdout != "200":
            os.remove(fn)
            raise SystemExit(f"FAIL {r.stdout} {url}")
        time.sleep(0.3)
    data = open(fn, "rb").read()
    return data if binary else data.decode("utf-8")


def write(rel, data):
    fn = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    mode = "wb" if isinstance(data, bytes) else "w"
    with open(fn, mode) as f:
        f.write(data)


def cf_decode(hexs):
    b = bytes.fromhex(hexs)
    return "".join(chr(c ^ b[0]) for c in b[1:])


def decloak_emails(html):
    """Undo Cloudflare email obfuscation so the static source holds the real address."""
    html = re.sub(r'href="/cdn-cgi/l/email-protection#([0-9a-f]+)"', lambda m: f'href="mailto:{cf_decode(m.group(1))}"', html)
    html = re.sub(
        r'<(?:span|a)\b[^>]*class="__cf_email__"[^>]*data-cfemail="([0-9a-f]+)"[^>]*>.*?</(?:span|a)>',
        lambda m: cf_decode(m.group(1)),
        html,
        flags=re.S,
    )
    if "cfemail" in html or "email-protection" in html:
        raise SystemExit("email obfuscation left over")
    return html


def localize(html):
    """Same-site absolute URLs -> root-relative, inside body markup only."""
    html = html.replace(ORIGIN + "/", "/").replace(ORIGIN + '"', '/"')
    return re.sub(r"\?ver=\d+", "", html)


assets = set()


def collect_assets(text):
    for m in re.finditer(r"""(?:%s)?(/wp-content/[^"'()\s?#>*]+\.[a-z0-9]{2,5})(?=["'()\s?#>])""" % re.escape(ORIGIN), text):
        assets.add(m.group(1))


pages = json.loads(fetch(ORIGIN + "/wp-json/wp/v2/pages?per_page=100&_fields=id,link,template"))
out, header, footer, base_css = [], None, None, None
KEEP_HEAD = re.compile(
    r'<meta (?:name="(?:description|twitter:[a-z]+)"|property="og:[a-z:_]+")[^>]*>'
    r'|<meta name=\'robots\'[^>]*>'
    r'|<script type="application/ld\+json">.*?</script>'
    r'|<link rel="canonical"[^>]*>',
    re.S,
)

for p in sorted(pages, key=lambda x: x["link"]):
    path = p["link"][len(ORIGIN):]
    slug = path.strip("/")
    h = fetch(p["link"])
    head = h[: h.index("</head>")]
    body = h[h.index("<body"):]
    collect_assets(h)

    styles = "\n".join(re.findall(r"<style[^>]*>(.*?)</style>", head, flags=re.S))
    hdr = body[body.index('<header class="site-header">'): body.index('<main id="main"')].rstrip() + "\n"
    ftr = body[body.index('<footer class="site-footer"'): body.index("</footer>") + 9] + "\n"
    hdr, ftr = localize(decloak_emails(hdr)), localize(decloak_emails(ftr))
    for name, cur, new in (("styles", base_css, styles), ("header", header, hdr), ("footer", footer, ftr)):
        if cur is not None and cur != new:
            raise SystemExit(f"{name} differs on {path}")
    base_css, header, footer = styles, hdr, ftr

    m0 = body.index('<main id="main" class="site-main">') + len('<main id="main" class="site-main">')
    main = body[m0: body.index('<footer class="site-footer"')]
    main = main[: main.rindex("</main>")]
    main = localize(decloak_emails(main))

    css = re.findall(r"<link rel='stylesheet' id='dr-jony-(?!fonts)[a-z-]+-css' href='%s([^'?]+)" % re.escape(ORIGIN), head)
    js = re.findall(r'<script id="dr-jony-[a-z-]+-js" src="%s([^"?]+)' % re.escape(ORIGIN), body)
    fonts = re.search(r"id='dr-jony-fonts-css' href='([^']+)'", head).group(1).replace("&#038;", "&")
    out.append({
        "path": path,
        "slug": slug,
        "title": re.search(r"<title>(.*?)</title>", head, flags=re.S).group(1),
        "head": "\n".join(m.group(0) for m in KEEP_HEAD.finditer(head)),
        "bodyClass": re.search(r'<body class="([^"]*)"', body).group(1),
        "css": css,
        "js": js,
        "fonts": fonts,
    })
    write(f"src/content/{slug.replace('/', '__') or 'index'}.html", main)

write("src/data/pages.json", json.dumps(out, ensure_ascii=False, indent=1) + "\n")
write("src/components/_header.html", header)
write("src/components/_footer.html", footer)
write("public/assets/wp-base.css", base_css + "\n")

# 404 page content (WordPress answers 404 for this URL by design)
r = subprocess.run(["curl", "-s", "-A", UA, ORIGIN + "/__astro-import-404__/"], capture_output=True, text=True).stdout
b = r[r.index("<body"):]
m0 = b.index('<main id="main" class="site-main">') + len('<main id="main" class="site-main">')
nf = b[m0: b.index('<footer class="site-footer"')]
write("src/content/404.html", localize(decloak_emails(nf[: nf.rindex("</main>")])))
write("src/data/404.json", json.dumps({
    "title": re.search(r"<title>(.*?)</title>", r, flags=re.S).group(1),
    "bodyClass": re.search(r'<body class="([^"]*)"', b).group(1),
    "css": re.findall(r"<link rel='stylesheet' id='dr-jony-(?!fonts)[a-z-]+-css' href='%s([^'?]+)" % re.escape(ORIGIN), r),
}, ensure_ascii=False, indent=1) + "\n")
collect_assets(r)

# assets: everything referenced by the HTML, then everything the CSS references
done = set()
while assets - done:
    for a in sorted(assets - done):
        done.add(a)
        data = fetch(ORIGIN + a, binary=True)
        write("public" + a, data)
        if a.endswith(".css"):
            base = a.rsplit("/", 1)[0]
            for u in re.findall(r"url\(\s*['\"]?([^'\")]+)", data.decode("utf-8")):
                if u.startswith(("data:", "http", "//", "#")):
                    continue
                u = u.split("?")[0].split("#")[0]
                assets.add(os.path.normpath(os.path.join(base, u)) if not u.startswith("/") else u)

write("public/sitemap.xml", fetch(ORIGIN + "/sitemap.xml"))
write("public/robots.txt", "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % ORIGIN)
print(f"pages {len(out)}  assets {len(done)}")
