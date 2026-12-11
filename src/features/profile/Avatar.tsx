import { useEffect, useState } from 'react'
import { useFinance } from '../../app/store'
import { db } from '../../db/database'
import { Icon } from '../../components/ui/Icon'

/** Blob URL yaşam döngüsü yönetilen görsel. Kaynak değişince eski URL serbest bırakılır. */
export function useMediaUrl(id: string | undefined) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    let created: string | null = null
    if (!id) { setUrl(null); return }
    db().media.get(id).then(m => {
      if (!alive || !m) return
      created = URL.createObjectURL(m.blob)
      setUrl(created)
    }).catch(() => setUrl(null))
    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [id])
  return url
}

export function AvatarImage() {
  const { profile } = useFinance()
  const url = useMediaUrl(profile?.avatarId)
  if (url) return <img src={url} alt="" />
  const initial = profile?.name?.trim().charAt(0).toLocaleUpperCase('tr-TR')
  return initial ? <span aria-hidden>{initial}</span> : <Icon name="user" size={18} />
}
