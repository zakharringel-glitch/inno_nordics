#!/usr/bin/env python3
"""
Check Norwegian translations on innowise-nordics.com.
The input file already contains the target Norwegian URLs.
For each URL we fetch the page and check whether its content
is actually translated into Norwegian.
"""

import asyncio
import csv
import sys
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

import aiohttp
from bs4 import BeautifulSoup

LINKS_FILE = Path("/Users/z.ringel/Downloads/links_nordic_site_full_domain.txt")
OUTPUT_CSV  = Path("/Users/z.ringel/nordic translates/translation_report.csv")
OUTPUT_TXT  = Path("/Users/z.ringel/nordic translates/translation_report.txt")

CONCURRENCY     = 15
REQUEST_TIMEOUT = 25

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "no,nb;q=0.9,nn;q=0.8,en;q=0.7",
}

# Common Norwegian words — higher hit rate → more Norwegian
NORWEGIAN_WORDS = {
    "og", "er", "ikke", "det", "som", "til", "på", "med", "for", "av",
    "en", "et", "den", "de", "vi", "du", "har", "vil", "kan", "skal",
    "var", "bli", "ta", "gi", "om", "at", "men", "fra", "når", "etter",
    "før", "over", "under", "mellom", "gjennom", "alle", "også", "bare",
    "mer", "mest", "svært", "god", "bedre", "best", "ny", "nye",
    "tjenester", "løsninger", "utvikling", "teknologi", "programvare",
    "kontakt", "blogg", "hjem", "om oss", "les mer", "finn ut",
    "våre", "vår", "dine", "din", "deg", "seg", "sin", "sine",
    "dette", "disse", "slik", "her", "der", "nå", "da", "så",
    "hva", "hvem", "hvordan", "hvorfor", "hvor",
}

# English phrases that signal the page was NOT translated
ENGLISH_MARKERS = [
    "our services", "contact us", "learn more", "get started",
    "about us", "case studies", "our team", "read more",
    "we provide", "we offer", "our experts",
    "years of experience", "get in touch", "let's talk",
    "schedule a call", "our solutions", "our clients",
    "we deliver", "trusted by", "book a call",
    "talk to our", "reach out", "drop us",
    "software development", "our approach",
]


@dataclass
class PageResult:
    url: str
    status: str          # OK | UNTRANSLATED | PARTIAL | MISSING | ERROR | TIMEOUT
    http_code: int = 0
    lang_attr: str = ""
    title: str = ""
    norwegian_score: float = 0.0
    english_markers: list = field(default_factory=list)
    notes: str = ""


def extract_visible_text(soup: BeautifulSoup) -> str:
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    return " ".join(soup.stripped_strings)


def score_norwegian(text: str) -> float:
    """Fraction of words that are common Norwegian function words (0–1)."""
    words = text.lower().split()
    if not words:
        return 0.0
    hits = sum(1 for w in words if w in NORWEGIAN_WORDS)
    # Normalise: ~5-10% hit rate is typical for Norwegian text
    return min(hits / max(len(words) * 0.07, 1), 1.0)


def find_english_markers(text: str) -> list[str]:
    lower = text.lower()
    return [m for m in ENGLISH_MARKERS if m in lower]


async def check_page(
    session: aiohttp.ClientSession,
    url: str,
    semaphore: asyncio.Semaphore,
) -> PageResult:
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
                    return PageResult(url=url, status="MISSING", http_code=code,
                                      notes="Page not found (404)")
                if code != 200:
                    return PageResult(url=url, status="ERROR", http_code=code,
                                      notes=f"HTTP {code}")

                html = await resp.text(errors="replace")
                soup = BeautifulSoup(html, "html.parser")

                # Language attribute
                html_tag = soup.find("html")
                lang = html_tag.get("lang", "") if html_tag else ""

                # Title
                title_tag = soup.find("title")
                title = title_tag.get_text(strip=True) if title_tag else ""

                # Visible text
                text = extract_visible_text(soup)

                no_score = score_norwegian(text)
                en_markers = find_english_markers(text)

                # Classify
                wrong_lang = bool(lang) and not lang.lower().startswith(("no", "nb", "nn"))

                if wrong_lang and no_score < 0.15:
                    status = "UNTRANSLATED"
                    notes = f"lang='{lang}', no Norwegian detected (score={no_score:.2f})"
                elif no_score < 0.15 and len(en_markers) >= 3:
                    status = "UNTRANSLATED"
                    notes = f"Score={no_score:.2f}, {len(en_markers)} English markers found"
                elif no_score < 0.25 and en_markers:
                    status = "PARTIAL"
                    notes = f"Score={no_score:.2f}, some English phrases remain"
                else:
                    status = "OK"
                    notes = f"Score={no_score:.2f}"
                    if wrong_lang:
                        status = "WRONG_LANG"
                        notes += f", lang='{lang}'"

                return PageResult(
                    url=url,
                    status=status,
                    http_code=code,
                    lang_attr=lang,
                    title=title,
                    norwegian_score=round(no_score, 3),
                    english_markers=en_markers,
                    notes=notes,
                )

        except asyncio.TimeoutError:
            return PageResult(url=url, status="TIMEOUT",
                              notes=f"Timed out after {REQUEST_TIMEOUT}s")
        except Exception as exc:
            return PageResult(url=url, status="ERROR", notes=str(exc)[:150])


STATUS_ORDER = {
    "UNTRANSLATED": 0,
    "MISSING":      1,
    "WRONG_LANG":   2,
    "PARTIAL":      3,
    "TIMEOUT":      4,
    "ERROR":        5,
    "OK":           6,
}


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
    results: list[PageResult] = []

    async with aiohttp.ClientSession(headers=HEADERS, connector=connector) as session:
        tasks = [check_page(session, url, semaphore) for url in urls]
        total = len(tasks)
        for i, coro in enumerate(asyncio.as_completed(tasks), 1):
            results.append(await coro)
            if i % 100 == 0 or i == total:
                print(f"  {i}/{total}", flush=True)

    results.sort(key=lambda r: (STATUS_ORDER.get(r.status, 9), r.url))

    # ── CSV ──────────────────────────────────────────────────────────────────
    with OUTPUT_CSV.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["Status", "HTTP", "Norwegian score", "Lang attr",
                    "English markers", "Notes", "Title", "URL"])
        for r in results:
            w.writerow([
                r.status, r.http_code, r.norwegian_score, r.lang_attr,
                "; ".join(r.english_markers), r.notes, r.title, r.url,
            ])

    # ── Text summary ─────────────────────────────────────────────────────────
    counts: dict[str, int] = {}
    for r in results:
        counts[r.status] = counts.get(r.status, 0) + 1

    lines = [
        "=" * 72,
        "NORWEGIAN TRANSLATION CHECK — REPORT",
        f"Generated : {datetime.now():%Y-%m-%d %H:%M:%S}",
        f"Total URLs: {len(results)}",
        "=" * 72, "",
        "SUMMARY:",
    ]
    for s, c in sorted(counts.items(), key=lambda x: STATUS_ORDER.get(x[0], 9)):
        mark = "" if s == "OK" else " ← NEEDS ATTENTION"
        lines.append(f"  {s:<18} {c:>4}{mark}")

    problem_statuses = {s for s in counts if s != "OK"}
    if problem_statuses:
        lines += ["", "=" * 72, "PROBLEM PAGES:", ""]
        for r in results:
            if r.status in problem_statuses:
                lines.append(f"[{r.status}] {r.url}")
                if r.english_markers:
                    lines.append(f"  English markers : {', '.join(r.english_markers[:6])}")
                lines.append(f"  Notes           : {r.notes}")
                if r.title:
                    lines.append(f"  Title           : {r.title}")
                lines.append("")

    OUTPUT_TXT.write_text("\n".join(lines), encoding="utf-8")

    print(f"\nFinished: {datetime.now():%H:%M:%S}")
    print(f"CSV  → {OUTPUT_CSV}")
    print(f"Text → {OUTPUT_TXT}")
    print("\nSummary:")
    for s, c in sorted(counts.items(), key=lambda x: STATUS_ORDER.get(x[0], 9)):
        print(f"  {s:<18} {c}")


if __name__ == "__main__":
    asyncio.run(main())
