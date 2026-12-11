import { useState } from 'react'
import { useFinance } from '../../app/store'
import { PageHeader } from '../../app/Layout'
import { Button, SegmentedControl, Sheet, useToast } from '../../components/ui'
import { CategoryIcon, IconPicker, SelectField, TextField } from '../../components/ui/fields'
import { archiveCategory, restoreCategory, saveCategory } from '../../db/repo'
import { newId } from '../../lib/id'
import type { Category, CategoryKind } from '../../domain/types'

export default function Categories() {
  const f = useFinance()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [edit, setEdit] = useState<Category | 'new' | null>(null)
  const list = f.categories.filter(c => c.kind === kind).sort((a, b) => a.order - b.order)
  const active = list.filter(c => !c.archived)
  const archived = list.filter(c => c.archived)
  const usage = (id: string) => f.transactions.filter(t => t.categoryId === id).length
  return (
    <div className="page page-narrow">
      <PageHeader title="Kategoriler" back="/profil" actions={<Button size="sm" icon="plus" onClick={() => setEdit('new')}>Yeni</Button>} />
      <SegmentedControl<CategoryKind> label="Kategori türü" value={kind} onChange={setKind} options={[{ value: 'expense', label: 'Gider' }, { value: 'income', label: 'Gelir' }]} />
      <section className="card" style={{ padding: 6 }}>
        <ul className="menu-list">
          {active.map(c => (
            <li key={c.id}><button type="button" className="menu-item" onClick={() => setEdit(c)}>
              <CategoryIcon category={c} kind={kind} />
              <span className="grow">{c.name}<span className="desc">{usage(c.id)} işlem{c.builtin ? ' · hazır' : ''}</span></span>
            </button></li>
          ))}
        </ul>
      </section>
      {archived.length > 0 && (
        <section className="card stack">
          <h2>Arşivlenmiş</h2>
          {archived.map(c => <div key={c.id} className="row between"><span className="row"><CategoryIcon category={c} kind={kind} />{c.name}</span><Button size="sm" variant="ghost" onClick={() => restoreCategory(c.id)}>Geri al</Button></div>)}
        </section>
      )}
      <p className="xsmall faint">Kullanılan kategoriler silinmez; arşivlenir ve eski işlemlerde görünmeye devam eder.</p>
      {edit && <CategoryForm kind={kind} initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </div>
  )
}

function CategoryForm({ kind, initial, onClose }: { kind: CategoryKind; initial?: Category; onClose(): void }) {
  const f = useFinance()
  const toast = useToast()
  const [name, setName] = useState(initial?.name ?? '')
  const [icon, setIcon] = useState(initial?.icon ?? 'tag')
  const [moveTo, setMoveTo] = useState('')
  const [busy, setBusy] = useState(false)
  const others = f.categories.filter(c => c.kind === kind && !c.archived && c.id !== initial?.id)
  return (
    <Sheet open onClose={onClose} title={initial ? 'Kategoriyi düzenle' : 'Yeni kategori'}>
      <div className="stack-lg">
        <TextField label="Ad" value={name} maxLength={40} onChange={e => setName(e.target.value)} />
        <IconPicker value={icon} onChange={setIcon} />
        <Button size="lg" block loading={busy} disabled={!name.trim()} onClick={async () => {
          setBusy(true)
          try {
            await saveCategory({ id: initial?.id ?? `user-${newId()}`, name: name.trim(), icon, kind, builtin: initial?.builtin ?? false, archived: initial?.archived ?? false, order: initial?.order ?? 1000 + f.categories.length })
            toast('Kategori kaydedildi.')
            onClose()
          } catch (e) { toast((e as Error).message, 'error') } finally { setBusy(false) }
        }}>Kaydet</Button>
        {initial && !initial.archived && (
          <div className="card-soft stack">
            <strong className="small">Arşivle</strong>
            <SelectField label="Mevcut işlemleri taşı (isteğe bağlı)" value={moveTo} onChange={setMoveTo} options={[{ value: '', label: 'Taşıma, kategoride kalsın' }, ...others.map(c => ({ value: c.id, label: c.name }))]} />
            <Button variant="secondary" icon="archive" onClick={async () => {
              try { await archiveCategory(initial.id, moveTo || undefined); toast('Kategori arşivlendi.'); onClose() } catch (e) { toast((e as Error).message, 'error') }
            }}>Kategoriyi arşivle</Button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
