import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { FinanceProvider, useFinance } from './store'
import { PrefsProvider } from './prefs'
import { ToastProvider } from '../components/ui'
import { AppLayout } from './Layout'
import { Dashboard } from '../features/dashboard/Dashboard'
import { Onboarding } from '../features/onboarding/Onboarding'
import { LockGate } from '../features/profile/LockGate'
import { ReminderRunner } from '../features/profile/Reminders'

const Analytics = lazy(() => import('../features/analytics/Analytics'))
const Accounts = lazy(() => import('../features/accounts/Accounts'))
const AccountDetail = lazy(() => import('../features/accounts/AccountDetail'))
const CardDetail = lazy(() => import('../features/cards/CardDetail'))
const Transactions = lazy(() => import('../features/transactions/Transactions'))
const TransactionForm = lazy(() => import('../features/transactions/TransactionForm'))
const TransactionDetail = lazy(() => import('../features/transactions/TransactionDetail'))
const Budget = lazy(() => import('../features/budgets/Budget'))
const Goals = lazy(() => import('../features/goals/Goals'))
const GoalDetail = lazy(() => import('../features/goals/GoalDetail'))
const Subscriptions = lazy(() => import('../features/subscriptions/Subscriptions'))
const Recurring = lazy(() => import('../features/recurring/Recurring'))
const FinanceCalendar = lazy(() => import('../features/calendar/FinanceCalendar'))
const Debts = lazy(() => import('../features/debts/Debts'))
const Assets = lazy(() => import('../features/assets/Assets'))
const Calculators = lazy(() => import('../features/calculators/Calculators'))
const Reports = lazy(() => import('../features/reports/Reports'))
const CsvImport = lazy(() => import('../features/import/CsvImport'))
const Profile = lazy(() => import('../features/profile/Profile'))
const Appearance = lazy(() => import('../features/profile/Appearance'))
const Privacy = lazy(() => import('../features/profile/Privacy'))
const DataManagement = lazy(() => import('../features/profile/DataManagement'))
const About = lazy(() => import('../features/profile/About'))
const Categories = lazy(() => import('../features/profile/Categories'))
const Notifications = lazy(() => import('../features/profile/Notifications'))
const Rates = lazy(() => import('../features/assets/Rates'))
const ShowcaseLoader = import.meta.env.VITE_SHOWCASE === '1' ? lazy(() => import('../showcase/ShowcaseLoader')) : null

function Loading() {
  return (
    <div className="page" aria-busy="true" aria-label="Yükleniyor">
      <div className="skeleton" style={{ height: 40, width: 180 }} />
      <div className="skeleton" style={{ height: 180 }} />
      <div className="skeleton" style={{ height: 120 }} />
    </div>
  )
}

function Gate({ children }: { children: ReactNode }) {
  const { ready, profile } = useFinance()
  // "Şimdilik Atla" bu tarayıcı oturumu boyunca geçerlidir (yenileme ve güncelleme sonrası da); veri oluşturmaz.
  const [skipped, setSkipped] = useState(() => { try { return sessionStorage.getItem('cep.onboardingSkipped') === '1' } catch { return false } })
  useEffect(() => {
    document.getElementById('boot')?.remove()
  }, [])
  if (!ready) return <div className="main"><Loading /></div>
  if (!profile?.onboarded && !skipped) return <Onboarding onSkip={() => { try { sessionStorage.setItem('cep.onboardingSkipped', '1') } catch { /* gizli mod */ } setSkipped(true) }} />
  return <>{children}</>
}

export function App() {
  return (
    <PrefsProvider>
      <ToastProvider>
        <FinanceProvider>
          <BrowserRouter>
            <LockGate>
              <Routes>
                {ShowcaseLoader && <Route path="/__showcase" element={<Suspense fallback={null}><ShowcaseLoader /></Suspense>} />}
                <Route element={<Gate><AppLayout /></Gate>}>
                  <Route index element={<Dashboard />} />
                  <Route path="*" element={<Suspense fallback={<Loading />}><LazyRoutes /></Suspense>} />
                </Route>
              </Routes>
              <ReminderRunner />
            </LockGate>
          </BrowserRouter>
        </FinanceProvider>
      </ToastProvider>
    </PrefsProvider>
  )
}

function LazyRoutes() {
  return (
    <Routes>
      <Route path="analiz" element={<Analytics />} />
      <Route path="hesaplar" element={<Accounts />} />
      <Route path="hesaplar/:id" element={<AccountDetail />} />
      <Route path="kartlar/:id" element={<CardDetail />} />
      <Route path="islemler" element={<Transactions />} />
      <Route path="islem/yeni" element={<TransactionForm />} />
      <Route path="islem/:id" element={<TransactionDetail />} />
      <Route path="islem/:id/duzenle" element={<TransactionForm />} />
      <Route path="butce" element={<Budget />} />
      <Route path="hedefler" element={<Goals />} />
      <Route path="hedefler/:id" element={<GoalDetail />} />
      <Route path="abonelikler" element={<Subscriptions />} />
      <Route path="tekrarlayan" element={<Recurring />} />
      <Route path="takvim" element={<FinanceCalendar />} />
      <Route path="borclar" element={<Debts />} />
      <Route path="varliklar" element={<Assets />} />
      <Route path="kurlar" element={<Rates />} />
      <Route path="araclar" element={<Calculators />} />
      <Route path="raporlar" element={<Reports />} />
      <Route path="ice-aktar" element={<CsvImport />} />
      <Route path="profil" element={<Profile />} />
      <Route path="profil/gorunum" element={<Appearance />} />
      <Route path="profil/gizlilik" element={<Privacy />} />
      <Route path="profil/verilerim" element={<DataManagement />} />
      <Route path="profil/kategoriler" element={<Categories />} />
      <Route path="profil/hatirlaticilar" element={<Notifications />} />
      <Route path="hakkinda" element={<About />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
