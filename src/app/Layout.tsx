import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Icon } from '../components/ui/Icon'
import { BrandLogo, Button } from '../components/ui'
import { onSync } from '../db/locks'
import { UpdateBanner } from './pwa'

const TABS = [
  { to: '/', label: 'Ana Sayfa', icon: 'home', end: true },
  { to: '/analiz', label: 'Analiz', icon: 'bar-chart' },
  { to: '/hesaplar', label: 'Hesaplar', icon: 'credit-card' },
  { to: '/butce', label: 'Bütçe', icon: 'pie-chart' },
]

const SECONDARY = [
  { to: '/islemler', label: 'İşlemler', icon: 'arrow-left-right' },
  { to: '/abonelikler', label: 'Abonelikler', icon: 'repeat' },
  { to: '/takvim', label: 'Finans Takvimi', icon: 'calendar' },
  { to: '/hedefler', label: 'Birikim Hedefleri', icon: 'target' },
  { to: '/borclar', label: 'Borç ve Alacaklar', icon: 'hand-coins' },
  { to: '/varliklar', label: 'Varlıklarım', icon: 'gem' },
  { to: '/raporlar', label: 'Raporlar', icon: 'file-text' },
]

export function AppLayout() {
  const location = useLocation()
  const [blocked, setBlocked] = useState<string | null>(null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    const onBlocked = () => setBlocked('Cep başka bir sekmede güncellendi. Verilerinizi korumak için bu sekmeyi yenileyin.')
    window.addEventListener('cep:db-blocked', onBlocked)
    const off = onSync(msg => {
      if (msg.type === 'restore-start') setBlocked('Başka bir sekmede yedekten geri yükleme sürüyor. Bu sırada değişiklik yapılamaz.')
      if (msg.type === 'restore-end') setBlocked(null)
    })
    return () => {
      window.removeEventListener('cep:db-blocked', onBlocked)
      off()
    }
  }, [])

  return (
    <div className="app-shell">
      <a href="#main" className="sr-only">İçeriğe atla</a>
      <nav className="sidebar" aria-label="Ana menü">
        <Link to="/" className="brand-link" aria-label="Cep ana sayfa"><BrandLogo height={30} /></Link>
        <Link to="/islem/yeni" className="btn btn-primary btn-block" style={{ marginBottom: 12 }}><Icon name="plus" />İşlem Ekle</Link>
        {TABS.map(t => (
          <NavLink key={t.to} to={t.to} end={t.end} className="side-item"><Icon name={t.icon} />{t.label}</NavLink>
        ))}
        <div className="side-sep" />
        <div className="side-label">Planlama ve kayıtlar</div>
        {SECONDARY.map(t => (
          <NavLink key={t.to} to={t.to} className="side-item"><Icon name={t.icon} />{t.label}</NavLink>
        ))}
        <div className="side-foot">
          <NavLink to="/profil" className="side-item"><Icon name="user" />Profil ve ayarlar</NavLink>
        </div>
      </nav>
      <main id="main" className="main" tabIndex={-1}>
        <UpdateBanner />
        {blocked && (
          <div className="banner warn" role="alert" style={{ maxWidth: 'var(--content-max)', margin: '0 auto 16px' }}>
            <Icon name="alert" />
            <div className="grow">{blocked}</div>
            <Button size="sm" variant="secondary" onClick={() => window.location.reload()}>Yenile</Button>
          </div>
        )}
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="Ana menü">
        {TABS.map(t => (
          <NavLink key={t.to} to={t.to} end={t.end} className="nav-item"><Icon name={t.icon} /><span>{t.label}</span></NavLink>
        ))}
      </nav>
    </div>
  )
}

export function PageHeader({ title, back, actions, subtitle }: { title: string; back?: string | true; actions?: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <header className="page-header">
      {back && <BackButton to={back === true ? undefined : back} />}
      <div className="grow">
        <h1>{title}</h1>
        {subtitle && <p className="small muted" style={{ marginTop: 2 }}>{subtitle}</p>}
      </div>
      {actions}
    </header>
  )
}

export function BackButton({ to }: { to?: string }) {
  const handle = () => {
    if (window.history.length > 1 && !to) window.history.back()
  }
  if (to) return <Link to={to} className="icon-btn plain" aria-label="Geri"><Icon name="arrow-left" /></Link>
  return <button type="button" className="icon-btn plain" aria-label="Geri" onClick={handle}><Icon name="arrow-left" /></button>
}
