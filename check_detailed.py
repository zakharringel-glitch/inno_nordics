#!/usr/bin/env python3
"""
Detailed Norwegian translation checker.
For every URL in the input file:
  1. Fetch the page.
  2. Extract each content zone (meta, headings, body paragraphs,
     buttons/CTAs, image alt-texts, links).
  3. Run langdetect on every text block ≥ 20 chars.
  4. Flag blocks detected as non-Norwegian and include the actual text.
  5. Write a CSV with one row per problematic block + a summary txt.
"""

import asyncio
import csv
import re
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import aiohttp
from bs4 import BeautifulSoup
from langdetect import detect, LangDetectException

# ── Config ────────────────────────────────────────────────────────────────────
LINKS_FILE  = Path("/Users/z.ringel/Downloads/links_nordic_site_full_domain.txt")
OUTPUT_CSV  = Path("/Users/z.ringel/nordic translates/detailed_report.csv")
OUTPUT_TXT  = Path("/Users/z.ringel/nordic translates/detailed_report.txt")

CONCURRENCY      = 10
REQUEST_TIMEOUT  = 25
MIN_TEXT_LEN     = 50   # skip short strings — langdetect is unreliable below this
MAX_SNIPPET_LEN  = 200  # chars to show in report

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "no,nb;q=0.9,nn;q=0.8,en;q=0.7",
}

# Zones we care about, in priority order
ZONES = [
    "meta_title",
    "meta_description",
    "h1", "h2", "h3", "h4",
    "paragraph",
    "button_cta",
    "link_text",
    "img_alt",
]


# ── Data classes ──────────────────────────────────────────────────────────────
@dataclass
class BlockIssue:
    url: str
    zone: str
    detected_lang: str
    text_snippet: str


@dataclass
class PageReport:
    url: str
    http_code: int = 0
    page_status: str = "OK"   # OK | MISSING | ERROR | TIMEOUT | HAS_ISSUES
    issues: list[BlockIssue] = field(default_factory=list)
    notes: str = ""


# ── Extraction helpers ────────────────────────────────────────────────────────
def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def extract_zones(soup: BeautifulSoup) -> dict[str, list[str]]:
    """Return {zone_name: [text, ...]} from the page."""
    z: dict[str, list[str]] = {k: [] for k in ZONES}

    # Meta
    title_tag = soup.find("title")
    if title_tag:
        t = _clean(title_tag.get_text())
        if t:
            z["meta_title"].append(t)

    # Only the standard <meta name="description">, not og:/twitter: variants
    for meta in soup.find_all("meta", attrs={"name": re.compile(r"^description$", re.I)}):
        t = _clean(meta.get("content", ""))
        if t:
            z["meta_description"].append(t)

    # Headings
    for level in ("h1", "h2", "h3", "h4"):
        for tag in soup.find_all(level):
            t = _clean(tag.get_text())
            if t:
                z[level].append(t)

    # Paragraphs (skip tiny ones — likely UI artefacts)
    for tag in soup.find_all("p"):
        t = _clean(tag.get_text())
        if len(t) >= MIN_TEXT_LEN:
            z["paragraph"].append(t)

    # Buttons + elements with CTA classes
    cta_classes = re.compile(r"btn|button|cta|cto", re.I)
    seen_btns: set[str] = set()
    for tag in soup.find_all(["button", "a"]):
        cls = " ".join(tag.get("class", []))
        if tag.name == "button" or cta_classes.search(cls):
            t = _clean(tag.get_text())
            if len(t) >= 3 and t not in seen_btns:
                seen_btns.add(t)
                z["button_cta"].append(t)

    # Standalone link text (navigation, anchor links)
    seen_links: set[str] = set()
    for tag in soup.find_all("a"):
        t = _clean(tag.get_text())
        if len(t) >= MIN_TEXT_LEN and t not in seen_links:
            seen_links.add(t)
            z["link_text"].append(t)

    # Image alt texts
    for tag in soup.find_all("img", alt=True):
        t = _clean(tag["alt"])
        if len(t) >= MIN_TEXT_LEN:
            z["img_alt"].append(t)

    return z


# ── Language detection ────────────────────────────────────────────────────────
# langdetect frequently confuses Norwegian with Danish/Swedish — accept all three
SCANDINAVIAN = {"no", "nb", "nn", "da", "sv"}

# Languages we definitely want to flag as untranslated
FOREIGN = {"en", "de", "fr", "ru", "pl", "es", "it", "nl", "pt", "zh",
           "ar", "ja", "ko", "fi", "et", "lt", "lv", "uk", "be", "cs",
           "sk", "hu", "ro", "bg", "hr", "sr", "sl", "tr"}


def is_norwegian(text: str) -> tuple[bool, str]:
    """Return (is_ok, detected_lang). Raises nothing."""
    try:
        lang = detect(text)
        # Only flag if clearly a foreign language, not Scandinavian confusion
        if lang in FOREIGN:
            return False, lang
        return True, lang
    except LangDetectException:
        return True, "?"   # ambiguous → don't flag


# ── Page checker ──────────────────────────────────────────────────────────────
async def check_page(
    session: aiohttp.ClientSession,
    url: str,
    semaphore: asyncio.Semaphore,
) -> PageReport:
    async with semaphore:
        try:
            async with session.get(
                url,
                timeout=aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
                allow_redirects=True,
                ssl=False,
            ) as resp:
                code = resp.status
                if code == 404:
                    return PageReport(url=url, http_code=code,
                                      page_status="MISSING", notes="404")
                if code != 200:
                    return PageReport(url=url, http_code=code,
                                      page_status="ERROR", notes=f"HTTP {code}")

                html = await resp.text(errors="replace")

        except asyncio.TimeoutError:
            return PageReport(url=url, page_status="TIMEOUT",
                              notes=f"timeout after {REQUEST_TIMEOUT}s")
        except Exception as exc:
            return PageReport(url=url, page_status="ERROR", notes=str(exc)[:120])

    # Parse outside the semaphore — CPU-bound
    soup = BeautifulSoup(html, "html.parser")
    # Remove boilerplate that is the same across all pages
    for tag in soup(["script", "style", "noscript", "iframe"]):
        tag.decompose()

    zones = extract_zones(soup)
    issues: list[BlockIssue] = []

    for zone, texts in zones.items():
        for text in texts:
            if len(text) < MIN_TEXT_LEN:
                continue
            ok, lang = is_norwegian(text)
            if not ok:
                snippet = text[:MAX_SNIPPET_LEN]
                if len(text) > MAX_SNIPPET_LEN:
                    snippet += "…"
                issues.append(BlockIssue(
                    url=url,
                    zone=zone,
                    detected_lang=lang,
                    text_snippet=snippet,
                ))

    status = "HAS_ISSUES" if issues else "OK"
    return PageReport(url=url, http_code=code, page_status=status, issues=issues)


# ── Main ──────────────────────────────────────────────────────────────────────
async def main():
    urls = [
        line.strip()
        for line in LINKS_FILE.read_text().splitlines()
        if line.strip().startswith("http")
    ]
    print(f"Loaded {len(urls)} URLs")
    print(f"Started: {datetime.now():%H:%M:%S}\n")

    semaphore = asyncio.Semaphore(CONCURRENCY)
    connector = aiohttp.TCPConnector(limit=CONCURRENCY, ssl=False)
    reports: list[PageReport] = []

    async with aiohttp.ClientSession(headers=HEADERS, connector=connector) as session:
        tasks = [check_page(session, url, semaphore) for url in urls]
        total = len(tasks)
        for i, coro in enumerate(asyncio.as_completed(tasks), 1):
            reports.append(await coro)
            if i % 100 == 0 or i == total:
                print(f"  {i}/{total}", flush=True)

    # Sort: problems first, then by URL
    STATUS_ORDER = {"HAS_ISSUES": 0, "MISSING": 1, "ERROR": 2, "TIMEOUT": 3, "OK": 4}
    reports.sort(key=lambda r: (STATUS_ORDER.get(r.page_status, 9), r.url))

    # ── CSV: one row per issue block ─────────────────────────────────────────
    with OUTPUT_CSV.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Page status", "HTTP", "Zone", "Detected lang",
                    "Untranslated text", "URL"])
        for rep in reports:
            if rep.issues:
                for iss in rep.issues:
                    w.writerow([rep.page_status, rep.http_code,
                                iss.zone, iss.detected_lang,
                                iss.text_snippet, rep.url])
            elif rep.page_status != "OK":
                w.writerow([rep.page_status, rep.http_code,
                            "", "", rep.notes, rep.url])

    # ── Text report ──────────────────────────────────────────────────────────
    counts: dict[str, int] = {}
    for r in reports:
        counts[r.page_status] = counts.get(r.page_status, 0) + 1

    # Count issues by zone across all pages
    zone_counts: dict[str, int] = {}
    total_issues = 0
    for r in reports:
        for iss in r.issues:
            zone_counts[iss.zone] = zone_counts.get(iss.zone, 0) + 1
            total_issues += 1

    lines = [
        "=" * 72,
        "DETAILED NORWEGIAN TRANSLATION REPORT",
        f"Generated : {datetime.now():%Y-%m-%d %H:%M:%S}",
        f"Total URLs: {len(reports)}",
        "=" * 72, "",
        "PAGES BY STATUS:",
    ]
    for s, c in sorted(counts.items(), key=lambda x: STATUS_ORDER.get(x[0], 9)):
        mark = " ← NEEDS ATTENTION" if s != "OK" else ""
        lines.append(f"  {s:<18} {c:>4}{mark}")

    lines += ["", f"Total untranslated blocks found: {total_issues}", ""]

    if zone_counts:
        lines.append("ISSUES BY ZONE:")
        for zone, cnt in sorted(zone_counts.items(), key=lambda x: -x[1]):
            lines.append(f"  {zone:<20} {cnt:>4} blocks")

    lines += ["", "=" * 72, "DETAILS PER PAGE:", ""]

    for rep in reports:
        if rep.page_status == "OK":
            continue
        lines.append(f"{'─'*72}")
        lines.append(f"[{rep.page_status}]  {rep.url}")
        if rep.notes and not rep.issues:
            lines.append(f"  Note: {rep.notes}")
        for iss in rep.issues:
            lines.append(f"  [{iss.zone}] (lang={iss.detected_lang})")
            lines.append(f"    \"{iss.text_snippet}\"")
        lines.append("")

    OUTPUT_TXT.write_text("\n".join(lines), encoding="utf-8")

    print(f"\nFinished: {datetime.now():%H:%M:%S}")
    print(f"CSV  → {OUTPUT_CSV}")
    print(f"Text → {OUTPUT_TXT}")
    print(f"\nPages with issues : {counts.get('HAS_ISSUES', 0)}")
    print(f"Missing pages     : {counts.get('MISSING', 0)}")
    print(f"OK pages          : {counts.get('OK', 0)}")
    print(f"Untranslated blocks total: {total_issues}")
    if zone_counts:
        print("\nIssues by zone:")
        for zone, cnt in sorted(zone_counts.items(), key=lambda x: -x[1]):
            print(f"  {zone:<20} {cnt}")


if __name__ == "__main__":
    asyncio.run(main())
