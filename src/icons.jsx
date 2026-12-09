// ---------------------------------------------------------------
// icons.jsx - Unified Elder Scrolls & Modern UI Iconography System
// Combines Lucide icons (ISC License) with custom angular Tamrielic
// 24x24 geometric SVGs sharing a uniform 1.65px stroke weight.
// ---------------------------------------------------------------
import React from 'react'
import {
  Swords,
  Sword,
  Shield,
  Heart,
  Sparkles,
  BookOpen,
  ScrollText,
  Backpack,
  FlaskConical,
  Crown,
  Skull,
  Flame,
  Compass,
  Feather,
  Users,
  Flag,
  Search,
  Plus,
  Minus,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  RefreshCw,
  LogOut,
  Upload,
  SlidersHorizontal,
  AlertTriangle,
  Zap,
  Eye,
  Hammer,
  Dices,
  RotateCcw,
  Link2,
  User,
  UserCheck,
  Scale,
  Clock,
  Target,
  Footprints,
  Brain,
  ShieldAlert,
  CheckCircle2,
  Info,
  ArrowUpDown,
  Moon,
  Sun,
  Wand2,
  Award,
  Activity,
  Bookmark,
  Layers,
  Package,
  MapPin,
  Snowflake,
  HeartPulse,
  Orbit,
  Ghost,
  Leaf,
  Star,
  Copy,
  Download,
  FileUp,
  History,
  EyeOff,
  Sliders,
  Music,
  Hand,
  PawPrint,
  Pin,
  PinOff,
} from 'lucide-react'

const SVG_BASE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

// ---- Custom Tamrielic / Nordic Geometric SVGs ----

export function SoulGemIcon({ size = 18, filled = false, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <polygon
        points="12,2 18.5,8.5 16.5,19.5 12,22 7.5,19.5 5.5,8.5"
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.24 : 0}
      />
      <polyline points="12,2 10.2,9 12,22" opacity="0.65" />
      <polyline points="5.5,8.5 10.2,9 18.5,8.5" opacity="0.55" />
      {filled && <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />}
    </svg>
  )
}

export function SeptimIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <circle cx="12" cy="12" r="9.25" />
      <polygon points="12,5.5 16.2,12 12,18.5 7.8,12" />
      <line x1="12" y1="8.2" x2="12" y2="15.8" opacity="0.7" />
    </svg>
  )
}

export function ConstellationIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <polyline points="4,17 9,11 14.5,13 20,6" opacity="0.7" />
      <line x1="9" y1="11" x2="11" y2="5" opacity="0.5" />
      <circle cx="4" cy="17" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="9" cy="11" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="13" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="20" cy="6" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="11" cy="5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function ShrineIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <path d="M4 20h16" />
      <path d="M6.5 20V10.5L12 4l5.5 6.5V20" />
      <polygon points="12,8.5 14.2,12 12,15.5 9.8,12" />
    </svg>
  )
}

export function NordicDiamondIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <polygon points="12,3 21,12 12,21 3,12" />
      <polygon points="12,7.5 16.5,12 12,16.5 7.5,12" fill="currentColor" fillOpacity="0.22" />
    </svg>
  )
}

export function D20Icon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <polygon points="12,2.2 20.5,7.2 20.5,16.8 12,21.8 3.5,16.8 3.5,7.2" />
      <polygon points="12,6.2 17.5,15.2 6.5,15.2" />
      <line x1="12" y1="2.2" x2="12" y2="6.2" opacity="0.65" />
      <line x1="20.5" y1="7.2" x2="17.5" y2="15.2" opacity="0.55" />
      <line x1="3.5" y1="7.2" x2="6.5" y2="15.2" opacity="0.55" />
      <line x1="12" y1="21.8" x2="17.5" y2="15.2" opacity="0.55" />
      <line x1="12" y1="21.8" x2="6.5" y2="15.2" opacity="0.55" />
    </svg>
  )
}

export function StressIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <polygon points="12,2.5 21.5,12 12,21.5 2.5,12" />
      <polyline points="12,6 10.2,11 13.8,13 12,18" />
    </svg>
  )
}

export function ResolveIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <path d="M12 2.5L19.5 6.5V13c0 4.2-3.2 7.2-7.5 8.5C7.7 20.2 4.5 17.2 4.5 13V6.5L12 2.5z" />
      <polygon points="12,7.2 15,12 12,16.8 9,12" fill="currentColor" fillOpacity="0.24" />
    </svg>
  )
}

export function HelmIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <path d="M5.5 13.5V10a6.5 6.5 0 0 1 13 0v3.5" />
      <path d="M5.5 13.5L7 20h10l1.5-6.5" />
      <path d="M9 12.5h6" />
      <path d="M12 12.5V20" />
      <path d="M5.5 9.5C3.5 8.5 2.5 6.5 3 4c1 1.6 2.2 2.5 4 2.8" />
      <path d="M18.5 9.5c2-1 3-3 2.5-5.5-1 1.6-2.2 2.5-4 2.8" />
    </svg>
  )
}

export function CuirassIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} className={`ico ${className}`} {...SVG_BASE}>
      <path d="M7 4l2.5 2h5L17 4l3 3.5-2.2 2.8V19l-5.8 2-5.8-2v-8.7L4 7.5 7 4z" />
      <line x1="12" y1="6" x2="12" y2="21" opacity="0.55" />
      <path d="M7.5 12.5h9" opacity="0.55" />
    </svg>
  )
}

export function AstrolabeCrest({ size = 56, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.2" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="28" opacity="0.28" />
      <circle cx="32" cy="32" r="21" opacity="0.5" strokeDasharray="2 4" />
      <polygon points="32,4 37,27 60,32 37,37 32,60 27,37 4,32 27,27" opacity="0.72" />
      <polygon points="32,14 44,32 32,50 20,32" opacity="0.9" />
      <circle cx="32" cy="32" r="4" fill="currentColor" fillOpacity="0.3" />
    </svg>
  )
}

// ---- Icon Registry ----
const LUCIDE_MAP = {
  // Navigation & Character Sheet Tabs
  overview: HelmIcon,
  attributes: Scale,
  combat: Swords,
  magic: Sparkles,
  inventory: Backpack,
  biography: Feather,
  journal: ScrollText,

  // RPG Domains
  weapon: Sword,
  weapons: Swords,
  armor: CuirassIcon,
  shield: Shield,
  shieldAlert: ShieldAlert,
  health: Heart,
  magicka: Zap,
  stamina: Activity,
  stress: StressIcon,
  resolve: ResolveIcon,
  soulGem: SoulGemIcon,
  septim: SeptimIcon,
  potion: FlaskConical,
  spell: Wand2,
  grimoire: BookOpen,
  constellation: ConstellationIcon,
  shrine: ShrineIcon,
  diamond: NordicDiamondIcon,
  d20: D20Icon,
  dice: Dices,
  crown: Crown,
  skull: Skull,
  flame: Flame,
  compass: Compass,
  factions: Users,
  flag: Flag,
  forge: Hammer,
  award: Award,
  eye: Eye,
  brain: Brain,
  speed: Footprints,
  target: Target,
  moon: Moon,
  sun: Sun,
  bookmark: Bookmark,
  layers: Layers,
  package: Package,
  location: MapPin,
  snowflake: Snowflake,
  heartPulse: HeartPulse,
  orbit: Orbit,
  ghost: Ghost,
  leaf: Leaf,
  star: Star,
  copy: Copy,
  download: Download,
  fileUp: FileUp,
  history: History,
  eyeOff: EyeOff,
  sliders: Sliders,
  lyre: Music,
  fist: Hand,
  paw: PawPrint,
  rune: Sparkles,
  crossedSwords: Swords,
  wand: Wand2,
  elixir: FlaskConical,
  lightning: Zap,
  heart: Heart,
  relic: Crown,
  pin: Pin,
  pinOff: PinOff,
  undo: RotateCcw,

  // Utility UI
  search: Search,
  plus: Plus,
  minus: Minus,
  close: X,
  check: Check,
  checkCircle: CheckCircle2,
  back: ChevronLeft,
  forward: ChevronRight,
  chevronDown: ChevronDown,
  chevronUp: ChevronUp,
  edit: Pencil,
  trash: Trash2,
  lock: Lock,
  unlock: Unlock,
  refresh: RefreshCw,
  signOut: LogOut,
  upload: Upload,
  filter: SlidersHorizontal,
  warn: AlertTriangle,
  reset: RotateCcw,
  link: Link2,
  user: User,
  userCheck: UserCheck,
  clock: Clock,
  info: Info,
  sort: ArrowUpDown,
}

export function Icon({ name, size = 16, className = '', strokeWidth = 1.65, ...rest }) {
  const Comp = LUCIDE_MAP[name]
  if (!Comp) return null
  if (
    Comp === SoulGemIcon ||
    Comp === SeptimIcon ||
    Comp === ConstellationIcon ||
    Comp === ShrineIcon ||
    Comp === NordicDiamondIcon ||
    Comp === D20Icon ||
    Comp === StressIcon ||
    Comp === ResolveIcon ||
    Comp === HelmIcon ||
    Comp === CuirassIcon
  ) {
    return <Comp size={size} className={className} {...rest} />
  }
  return <Comp size={size} strokeWidth={strokeWidth} className={`ico ${className}`} aria-hidden="true" {...rest} />
}

// ---- Distinctive Elder Scrolls & D&D Spell Icon Resolver ----
export function SpellIcon({ spell, size = 16, className = '' }) {
  const dmg = (spell?.damageTypes || []).map((d) => String(d).toLowerCase())
  const es = (spell?.esSchools || []).map((s) => String(s).toLowerCase())
  const school = (spell?.school || '').toLowerCase()

  if (dmg.includes('fire')) return <Flame size={size} strokeWidth={1.65} className={`ico spell-ico fire ${className}`} aria-hidden="true" />
  if (dmg.includes('cold')) return <Snowflake size={size} strokeWidth={1.65} className={`ico spell-ico cold ${className}`} aria-hidden="true" />
  if (dmg.includes('lightning') || dmg.includes('thunder')) return <Zap size={size} strokeWidth={1.65} className={`ico spell-ico shock ${className}`} aria-hidden="true" />
  if (spell?.healing || es.includes('restoration')) return <HeartPulse size={size} strokeWidth={1.65} className={`ico spell-ico restoration ${className}`} aria-hidden="true" />
  if (es.includes('soul magic')) return <SoulGemIcon size={size} filled className={`spell-ico soul ${className}`} />
  if (es.includes('lunar magic')) return <Moon size={size} strokeWidth={1.65} className={`ico spell-ico lunar ${className}`} aria-hidden="true" />
  if (es.includes('shadow magic')) return <Ghost size={size} strokeWidth={1.65} className={`ico spell-ico shadow ${className}`} aria-hidden="true" />
  if (es.includes('divine magic')) return <ShrineIcon size={size} className={`spell-ico divine ${className}`} />
  if (es.includes('nature magic')) return <Leaf size={size} strokeWidth={1.65} className={`ico spell-ico nature ${className}`} aria-hidden="true" />

  if (school === 'abjuration') return <Shield size={size} strokeWidth={1.65} className={`ico spell-ico abjuration ${className}`} aria-hidden="true" />
  if (school === 'conjuration') return <Orbit size={size} strokeWidth={1.65} className={`ico spell-ico conjuration ${className}`} aria-hidden="true" />
  if (school === 'divination') return <Eye size={size} strokeWidth={1.65} className={`ico spell-ico divination ${className}`} aria-hidden="true" />
  if (school === 'enchantment') return <Sparkles size={size} strokeWidth={1.65} className={`ico spell-ico enchantment ${className}`} aria-hidden="true" />
  if (school === 'illusion') return <Moon size={size} strokeWidth={1.65} className={`ico spell-ico illusion ${className}`} aria-hidden="true" />
  if (school === 'necromancy') return <Skull size={size} strokeWidth={1.65} className={`ico spell-ico necromancy ${className}`} aria-hidden="true" />
  if (school === 'transmutation') return <Wand2 size={size} strokeWidth={1.65} className={`ico spell-ico transmutation ${className}`} aria-hidden="true" />
  return <Flame size={size} strokeWidth={1.65} className={`ico spell-ico evocation ${className}`} aria-hidden="true" />
}
