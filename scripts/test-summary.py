"""Son doğrulama çıktılarından docs/reports/evidence/final-release/test-summary.md üretir (ölçülen değerler, uydurma yok)."""
import re, datetime, pathlib
W = pathlib.Path('.work')
def read(n): p = W / n; return p.read_text(encoding='utf-8', errors='replace') if p.exists() else ''
strip = lambda s: re.sub(r'\x1b\[[0-9;]*m', '', s)
checks = strip(read('final-checks.txt')); vit = strip(read('final-vitest.txt')); e2e = strip(read('final-e2e.txt')); live = strip(read('final-live.txt'))
def lines(s, pat): return [l.strip() for l in s.splitlines() if re.search(pat, l)]
out = [f"# Test Özeti", "", f"Oluşturma: {datetime.datetime.now().isoformat(timespec='seconds')} · Ortam: Windows 11, Node v26.13.1, Playwright 1.65.2", "",
"## Statik kontroller", *[f"- {l}" for l in lines(checks, 'OK|error')], "",
"## Vitest", *[f"- {l}" for l in lines(vit, r'Test Files|Tests ')], "",
"## Playwright (yerel: tanıtım + üretim derlemesi)", *[f"- {l}" for l in lines(e2e, r'^\s*\d+ (passed|failed|skipped|flaky)')], "",
"### Ayrıntı", "```", *[l for l in lines(e2e, r'^\s*(ok|x|-)\s+\d+ \[')], "```", "",
"## Playwright (canlı: https://cep-app.iz-app.workers.dev)", *[f"- {l}" for l in lines(live, r'^\s*\d+ (passed|failed|skipped|flaky)')], "```", *[l for l in lines(live, r'^\s*(ok|x|-)\s+\d+ \[')], "```", "",
"Not: Atlanan testler — canlı test yalnızca LIVE_URL ile çalışır; yerel çevrimdışı testi Playwright Firefox'ta atlanır; tarayıcı performans ölçümü yalnızca Chromium'da çalışır."]
pathlib.Path('docs/reports/evidence/final-release/test-summary.md').write_text("\n".join(out) + "\n", encoding='utf-8')
print("\n".join(out[:20]))
