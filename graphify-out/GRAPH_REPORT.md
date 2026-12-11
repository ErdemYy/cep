# Graph Report - CEP  (2026-12-11)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 877 nodes · 3988 edges · 29 communities (28 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 27
- Community 28

## God Nodes (most connected - your core abstractions)
1. `Button()` - 79 edges
2. `useFinance()` - 75 edges
3. `Icon()` - 73 edges
4. `db()` - 63 edges
5. `useToast()` - 58 edges
6. `PageHeader()` - 46 edges
7. `Money()` - 46 edges
8. `formatDate()` - 44 edges
9. `write()` - 44 edges
10. `react` - 44 edges

## Surprising Connections (you probably didn't know these)
- `nw()` --calls--> `netWorth()`  [EXTRACTED]
  tests/unit/ledger.test.ts → src/domain/statistics.ts
- `Row` --references--> `Transaction`  [EXTRACTED]
  src/features/import/CsvImport.tsx → src/domain/types.ts
- `IcsEvent` --references--> `ISODate`  [EXTRACTED]
  src/lib/ics.ts → src/domain/dates.ts
- `balancedPerCurrency()` --calls--> `journal()`  [EXTRACTED]
  tests/unit/ledger.test.ts → src/domain/ledger.ts
- `synth()` --calls--> `addDays()`  [EXTRACTED]
  tests/unit/performance.test.ts → src/domain/dates.ts

## Import Cycles
- None detected.

## Communities (29 total, 1 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.08
Nodes (111): react, PageHeader(), ThemePref, useBusy(), useFinance(), WORDMARK, SubscriptionAvatar(), RecurrenceField() (+103 more)

### Community 1 - "Community 1"
Cohesion: 0.06
Nodes (86): dexie, Ctx, EMPTY, Finance, FinanceData, CepDB, DB_NAME, setDatabaseForTests() (+78 more)

### Community 2 - "Community 2"
Cohesion: 0.07
Nodes (93): react-router-dom, usePrefs(), BarChart(), BarGroup, CHART_COLORS, DonutChart(), DonutSlice, LineChart() (+85 more)

### Community 3 - "Community 3"
Cohesion: 0.09
Nodes (86): vitest, FinanceProvider(), useToday(), restoreBackup(), db(), withWriteLock(), AccountInput, addGoalContribution() (+78 more)

### Community 4 - "Community 4"
Cohesion: 0.07
Nodes (53): RFC-4180, useMoneyText(), budgetSplit(), CalcResult, checkMinor(), Compounding, compoundInterest(), LIMITS (+45 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (31): description, devDependencies, eslint@9, @eslint/js@9, eslint-plugin-react-hooks@5, @expo-google-fonts/inter@*, @expo-google-fonts/plus-jakarta-sans@*, fake-indexeddb@6 (+23 more)

### Community 6 - "Community 6"
Cohesion: 0.14
Nodes (27): About, AccountDetail, Accounts, Analytics, Appearance, Assets, Budget, Calculators (+19 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (26): accountSchema, assetSchema, budgetSchema, categorySchema, contributionSchema, currency, date, debtSchema (+18 more)

### Community 8 - "Community 8"
Cohesion: 0.12
Nodes (15): VITE_SHOWCASE, jobs, test, name, on, permissions, contents, env (+7 more)

### Community 9 - "Community 9"
Cohesion: 0.17
Nodes (12): BeforeInstallPromptEvent, emit(), installListeners, isStandalone(), listeners, registerServiceWorker(), useInstallPrompt(), useOfflineReady() (+4 more)

### Community 10 - "Community 10"
Cohesion: 0.21
Nodes (15): BrandSymbol(), LockGate(), LockScreen(), refresh(), b64(), backoffMs(), derive(), getLock() (+7 more)

### Community 11 - "Community 11"
Cohesion: 0.11
Nodes (18): compilerOptions, exactOptionalPropertyTypes, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 12 - "Community 12"
Cohesion: 0.17
Nodes (10): compare(), fit(), font(), card(), font(), gradient(), load(), logo() (+2 more)

### Community 13 - "Community 13"
Cohesion: 0.18
Nodes (9): @playwright/test@1.65.2, @playwright/test, balanceOf(), createAccount(), fresh(), onboard(), pickAccount(), PROD (+1 more)

### Community 14 - "Community 14"
Cohesion: 0.12
Nodes (16): dependencies, dexie@4, fflate@0.8, @fontsource-variable/inter@5, @fontsource-variable/plus-jakarta-sans@5, lucide-react@0.577.0, react@19.2.0, react-dom@19.2.0 (+8 more)

### Community 15 - "Community 15"
Cohesion: 0.13
Nodes (12): pdf-lib@1, pdf-lib, A4, BRAND, buildPdf(), ensure(), newPage(), INK (+4 more)

### Community 16 - "Community 16"
Cohesion: 0.15
Nodes (14): BackupSummary, EXT, KDF, LIMITS, MAGIC, MAGIC_BYTES, ParsedBackup, DATA_TABLES (+6 more)

### Community 17 - "Community 17"
Cohesion: 0.33
Nodes (9): BackupError, checkIntegrity(), unique(), createBackupArchive(), openBackupFile(), parseBackup(), readArchive(), sha256Hex() (+1 more)

### Community 18 - "Community 18"
Cohesion: 0.19
Nodes (11): @pdf-lib/fontkit@1, @pdf-lib/fontkit, font, iconSvg(), lockup(), PALETTE, paths, run (+3 more)

### Community 19 - "Community 19"
Cohesion: 0.17
Nodes (9): EXCLUDE, files, hash, outDir, root, sw, urls, version (+1 more)

### Community 20 - "Community 20"
Cohesion: 0.20
Nodes (10): scripts, assets, build, build:showcase, dev, lint, preview, test (+2 more)

### Community 21 - "Community 21"
Cohesion: 0.24
Nodes (9): App(), Gate(), Loading(), ToastProvider(), EventType, ReminderType, ReminderRunner(), shownToday() (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.32
Nodes (5): Ctx, media(), Prefs, PrefsProvider(), readTheme()

### Community 23 - "Community 23"
Cohesion: 0.15
Nodes (13): AppLayout(), BackButton(), SECONDARY, TABS, subscribe(), UpdateBanner(), BrandLogo(), broadcast() (+5 more)

### Community 24 - "Community 24"
Cohesion: 0.33
Nodes (5): vite@7, @vitejs/plugin-react@5, vite, @vitejs/plugin-react, pkg

### Community 25 - "Community 25"
Cohesion: 0.67
Nodes (4): b64(), checkPasswordStrength(), encryptArchive(), run()

### Community 27 - "Community 27"
Cohesion: 0.29
Nodes (8): MONTH_STEPS, monthlyEquivalent(), occurrenceAt(), occurrencesBetween(), PERIOD_LABELS, yearlyEquivalent(), Period, Recurrence

### Community 28 - "Community 28"
Cohesion: 0.33
Nodes (6): decryptArchive(), deriveKey(), isEncrypted(), unb64(), onFile(), verify()

## Knowledge Gaps
- **1 isolated node(s):** `RFC-4180`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 205 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Community 0` to `Community 1`, `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 9`, `Community 10`, `Community 14`, `Community 21`, `Community 22`, `Community 23`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `RFC-4180` to the rest of the system?**
  _1 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.08420737189092 - nodes in this community are weakly interconnected._
- **Why does `react-router-dom` connect `Community 2` to `Community 0`, `Community 1`, `Community 4`, `Community 5`, `Community 6`, `Community 14`, `Community 23`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06273338312173264 - nodes in this community are weakly interconnected._
- **Why does `@playwright/test` connect `Community 13` to `Community 18`, `Community 5`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.06922090870246404 - nodes in this community are weakly interconnected._