import { PageHeader } from '../../app/Layout'
import { usePrefs, type ThemePref } from '../../app/prefs'
import { SegmentedControl, Switch } from '../../components/ui'
import { Icon } from '../../components/ui/Icon'

export default function Appearance() {
  const { theme, setTheme, resolved, hidden, setHidden } = usePrefs()
  return (
    <div className="page page-narrow">
      <PageHeader title="Görünüm" back="/profil" />
      <section className="card stack-lg">
        <h2>Tema</h2>
        <SegmentedControl<ThemePref> label="Tema" value={theme} onChange={setTheme}
          options={[{ value: 'light', label: <span className="row" style={{ gap: 6 }}><Icon name="sun" size={16} />Açık</span> }, { value: 'dark', label: <span className="row" style={{ gap: 6 }}><Icon name="moon" size={16} />Koyu</span> }, { value: 'system', label: <span className="row" style={{ gap: 6 }}><Icon name="monitor" size={16} />Sistem</span> }]} />
        <p className="small muted">Şu an {resolved === 'dark' ? 'koyu' : 'açık'} tema kullanılıyor. Sistem seçeneği cihazının ayarını izler.</p>
      </section>
      <section className="card stack">
        <Switch checked={hidden} onChange={setHidden} label="Tutarları gizle" />
        <p className="xsmall faint">Ekrandaki tutarları maskeler; verileri şifrelemez. Ana sayfadaki göz simgesiyle de değiştirilebilir.</p>
      </section>
    </div>
  )
}
