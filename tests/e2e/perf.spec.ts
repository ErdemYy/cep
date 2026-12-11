/** Tarayıcı yükleme ölçümü (üretim derlemesi, yerel sunucu, ağ kısıtlaması yok). Sonuç: docs/reports/evidence/final-release/browser-performance.json */
import { test } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { PROD } from './helpers'
test('üretim derlemesi yükleme metrikleri', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Yalnızca Chromium ölçümü')
  const runs: Record<string, number>[] = []
  for (let i = 0; i < 5; i++) {
    const ctx = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })
    const p = await ctx.newPage()
    await p.goto(`${PROD}/`)
    await p.getByRole('button', { name: 'Başlayalım' }).waitFor()
    runs.push(await p.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
      const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1
      const res = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
      return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), fcp: Math.round(fcp), interactiveOnboarding: Math.round(performance.now()), transferKB: Math.round(res.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024 + n.transferSize / 1024) }
    }))
    await ctx.close()
  }
  const avg = (k: string) => Math.round(runs.reduce((s, r) => s + r[k]!, 0) / runs.length)
  writeFileSync('docs/reports/evidence/final-release/browser-performance.json', JSON.stringify({ measuredAt: new Date().toISOString(), environment: 'Playwright Chromium, yerel vite preview (dist), ağ kısıtlaması yok, 390×844 mobil emülasyon, soğuk önbellek, 5 tekrar', unit: 'ms / KB', average: { domContentLoaded: avg('domContentLoaded'), load: avg('load'), fcp: avg('fcp'), onboardingVisible: avg('interactiveOnboarding'), transferKB: avg('transferKB') }, runs }, null, 2))
})
