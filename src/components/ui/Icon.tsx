import {
  AppWindow, ArrowDownLeft, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, Award, BarChart3, Bell, Bot, Briefcase, Building, Calculator, Calendar,
  CalendarClock, Camera, Car, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleEllipsis, Clapperboard, Cloud, Code, Coins, CreditCard,
  Database, Download, Dumbbell, Eye, EyeOff, FileText, Filter, Gamepad2, Gem, Gift, GraduationCap, HandCoins, HeartPulse, Home, Image, Info, Landmark,
  Laptop, Layers, LineChart, Lock, LogOut, Moon, MoreHorizontal, Music, Newspaper, PawPrint, PiggyBank, Pencil, Plane, Plus, PlusCircle, Receipt, Repeat,
  Scale, Search, Settings, Share2, Shield, ShoppingBag, ShoppingCart, Smartphone, Sofa, Sparkles, Sun, SunMoon, Tag, Target, Trash2, TrendingDown,
  TrendingUp, Tv, Upload, User, Users, Utensils, Wallet, Wifi, X, Archive, RotateCcw, Banknote, PieChart, ListFilter, CircleCheck, Clock, Undo2,
  KeyRound, Sprout, Bitcoin, LineChart as Chart, Fingerprint, HardDrive, Monitor, type LucideIcon,
} from 'lucide-react'

export const ICONS: Record<string, LucideIcon> = {
  'app-window': AppWindow, 'arrow-down-left': ArrowDownLeft, 'arrow-left': ArrowLeft, 'arrow-left-right': ArrowLeftRight, 'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight,
  award: Award, 'bar-chart': BarChart3, bell: Bell, bot: Bot, briefcase: Briefcase, building: Building, calculator: Calculator, calendar: Calendar, 'calendar-clock': CalendarClock,
  camera: Camera, car: Car, check: Check, 'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, alert: CircleAlert, 'circle-ellipsis': CircleEllipsis,
  clapperboard: Clapperboard, cloud: Cloud, code: Code, coins: Coins, 'credit-card': CreditCard, database: Database, download: Download, dumbbell: Dumbbell, eye: Eye, 'eye-off': EyeOff,
  'file-text': FileText, filter: Filter, 'gamepad-2': Gamepad2, gem: Gem, gift: Gift, 'graduation-cap': GraduationCap, 'hand-coins': HandCoins, 'heart-pulse': HeartPulse, home: Home,
  image: Image, info: Info, landmark: Landmark, laptop: Laptop, layers: Layers, 'line-chart': LineChart, lock: Lock, 'log-out': LogOut, moon: Moon, more: MoreHorizontal, music: Music,
  newspaper: Newspaper, 'paw-print': PawPrint, 'piggy-bank': PiggyBank, pencil: Pencil, plane: Plane, plus: Plus, 'plus-circle': PlusCircle, receipt: Receipt, repeat: Repeat,
  scale: Scale, search: Search, settings: Settings, share: Share2, shield: Shield, 'shopping-bag': ShoppingBag, 'shopping-cart': ShoppingCart, smartphone: Smartphone, sofa: Sofa,
  sparkles: Sparkles, sun: Sun, 'sun-moon': SunMoon, tag: Tag, target: Target, trash: Trash2, 'trending-down': TrendingDown, 'trending-up': TrendingUp, tv: Tv, upload: Upload,
  user: User, users: Users, utensils: Utensils, wallet: Wallet, wifi: Wifi, x: X, archive: Archive, 'rotate-ccw': RotateCcw, banknote: Banknote, 'pie-chart': PieChart,
  'list-filter': ListFilter, 'circle-check': CircleCheck, clock: Clock, undo: Undo2, key: KeyRound, sprout: Sprout, bitcoin: Bitcoin, chart: Chart, fingerprint: Fingerprint,
  'hard-drive': HardDrive, monitor: Monitor,
}

/** Kullanıcının kategori/hesap/hedef için seçebileceği ikonlar */
export const PICKABLE_ICONS = [
  'shopping-cart', 'utensils', 'car', 'home', 'receipt', 'repeat', 'shopping-bag', 'graduation-cap', 'heart-pulse', 'dumbbell', 'clapperboard', 'laptop', 'plane', 'sparkles',
  'sofa', 'users', 'gift', 'landmark', 'paw-print', 'circle-ellipsis', 'briefcase', 'wallet', 'building', 'tag', 'award', 'coins', 'piggy-bank', 'target', 'smartphone',
  'music', 'tv', 'gamepad-2', 'cloud', 'wifi', 'banknote', 'gem', 'sprout', 'credit-card', 'hand-coins', 'bitcoin',
]

export function Icon({ name, size, className, label }: { name: string; size?: number; className?: string; label?: string }) {
  const C = ICONS[name] ?? CircleEllipsis
  return <C width={size} height={size} className={className} aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined} />
}
