import type { Category } from './types'

/** Hazır gider kategorileri (18+). Kimlikler kararlıdır; yedek ve CSV eşleştirmesi bu kimliklere dayanır. */
export const BUILTIN_EXPENSE: [string, string, string][] = [
  ['exp-groceries', 'Market', 'shopping-cart'],
  ['exp-food', 'Yemek ve içecek', 'utensils'],
  ['exp-transport', 'Ulaşım', 'car'],
  ['exp-rent', 'Kira', 'home'],
  ['exp-bills', 'Faturalar', 'receipt'],
  ['exp-subscriptions', 'Abonelikler', 'repeat'],
  ['exp-shopping', 'Alışveriş', 'shopping-bag'],
  ['exp-education', 'Eğitim', 'graduation-cap'],
  ['exp-health', 'Sağlık', 'heart-pulse'],
  ['exp-sport', 'Spor', 'dumbbell'],
  ['exp-entertainment', 'Eğlence', 'clapperboard'],
  ['exp-tech', 'Teknoloji', 'laptop'],
  ['exp-travel', 'Seyahat', 'plane'],
  ['exp-care', 'Kişisel bakım', 'sparkles'],
  ['exp-house', 'Ev', 'sofa'],
  ['exp-family', 'Aile', 'users'],
  ['exp-gifts', 'Hediyeler', 'gift'],
  ['exp-fees', 'Banka ve kart ücretleri', 'landmark'],
  ['exp-pets', 'Evcil hayvan', 'paw-print'],
  ['exp-other', 'Diğer', 'circle-ellipsis'],
]

export const BUILTIN_INCOME: [string, string, string][] = [
  ['inc-salary', 'Maaş', 'briefcase'],
  ['inc-freelance', 'Freelance', 'laptop'],
  ['inc-scholarship', 'Burs', 'graduation-cap'],
  ['inc-allowance', 'Harçlık', 'wallet'],
  ['inc-side', 'Ek gelir', 'plus-circle'],
  ['inc-rent', 'Kira geliri', 'building'],
  ['inc-sales', 'Satış', 'tag'],
  ['inc-bonus', 'Prim', 'award'],
  ['inc-gift', 'Hediye', 'gift'],
  ['inc-other', 'Diğer gelir', 'circle-ellipsis'],
]

export function builtinCategories(): Category[] {
  return [
    ...BUILTIN_EXPENSE.map(([id, name, icon], order) => ({ id, name, icon, kind: 'expense' as const, builtin: true, archived: false, order })),
    ...BUILTIN_INCOME.map(([id, name, icon], order) => ({ id, name, icon, kind: 'income' as const, builtin: true, archived: false, order })),
  ]
}

export interface SubscriptionTemplate { id: string; name: string; group: string }

/**
 * Abonelik şablonları yalnızca ad ve gruptur. Fiyat içermez; güncel fiyatlar doğrulanmadığı için
 * tutarı kullanıcı girer. Marka logosu kullanılmaz; genel kategori ikonu gösterilir.
 */
export const SUBSCRIPTION_GROUPS: Record<string, { label: string; icon: string }> = {
  video: { label: 'Video', icon: 'tv' },
  music: { label: 'Müzik', icon: 'music' },
  ai: { label: 'Yapay zekâ', icon: 'bot' },
  cloud: { label: 'Bulut depolama', icon: 'cloud' },
  dev: { label: 'Yazılım geliştirme', icon: 'code' },
  game: { label: 'Oyun', icon: 'gamepad-2' },
  education: { label: 'Eğitim', icon: 'graduation-cap' },
  sport: { label: 'Spor', icon: 'dumbbell' },
  internet: { label: 'İnternet', icon: 'wifi' },
  phone: { label: 'Telefon', icon: 'smartphone' },
  news: { label: 'Haber ve okuma', icon: 'newspaper' },
  software: { label: 'Yazılım', icon: 'app-window' },
  other: { label: 'Diğer', icon: 'repeat' },
}

export const SUBSCRIPTION_TEMPLATES: SubscriptionTemplate[] = [
  ['netflix', 'Netflix', 'video'], ['youtube-premium', 'YouTube Premium', 'video'], ['disney-plus', 'Disney+', 'video'],
  ['prime-video', 'Prime Video', 'video'], ['blutv', 'BluTV / Max', 'video'], ['exxen', 'Exxen', 'video'], ['gain', 'Gain', 'video'], ['tod', 'TOD', 'video'],
  ['spotify', 'Spotify', 'music'], ['apple-music', 'Apple Music', 'music'], ['youtube-music', 'YouTube Music', 'music'], ['fizy', 'fizy', 'music'],
  ['chatgpt', 'ChatGPT', 'ai'], ['claude', 'Claude', 'ai'], ['gemini', 'Gemini', 'ai'], ['github-copilot', 'GitHub Copilot', 'dev'], ['cursor', 'Cursor', 'dev'],
  ['icloud', 'iCloud+', 'cloud'], ['google-one', 'Google One', 'cloud'], ['dropbox', 'Dropbox', 'cloud'], ['onedrive', 'Microsoft 365', 'software'],
  ['adobe', 'Adobe Creative Cloud', 'software'], ['notion', 'Notion', 'software'], ['canva', 'Canva', 'software'],
  ['xbox-game-pass', 'Xbox Game Pass', 'game'], ['playstation-plus', 'PlayStation Plus', 'game'], ['nintendo', 'Nintendo Switch Online', 'game'],
  ['duolingo', 'Duolingo', 'education'], ['udemy', 'Udemy', 'education'], ['coursera', 'Coursera Plus', 'education'],
  ['gym', 'Spor salonu üyeliği', 'sport'], ['home-internet', 'Ev interneti', 'internet'], ['mobile-line', 'Mobil hat', 'phone'],
  ['news', 'Dijital gazete', 'news'], ['storytel', 'Sesli kitap', 'news'],
].map(([id, name, group]) => ({ id: id as string, name: name as string, group: group as string }))

export const ACCOUNT_KIND_LABELS = {
  cash: 'Nakit',
  checking: 'Vadesiz hesap',
  savings: 'Birikim hesabı',
  deposit: 'Vadeli hesap',
  wallet: 'Dijital cüzdan',
  fx: 'Döviz hesabı',
  other: 'Diğer varlık hesabı',
  credit_card: 'Kredi kartı',
} as const

export const ASSET_TYPE_LABELS = {
  cash: 'Nakit', deposit: 'Banka mevduatı', fx: 'Döviz', gold: 'Altın', metal: 'Diğer kıymetli metal',
  stock: 'Hisse senedi (manuel)', fund: 'Fon (manuel)', crypto: 'Kripto varlık (manuel)', other: 'Diğer varlık',
} as const

export const VISUAL_STYLE_LABELS = { forest: 'Orman', obsidian: 'Obsidyen', silver: 'Gümüş', sage: 'Adaçayı', midnight: 'Gece mavisi' } as const
