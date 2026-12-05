// One icon family everywhere: Lucide (ISC licence, see THIRD_PARTY_NOTICES.md).
// Only the icons listed here are bundled.
import {
  ArrowLeft, Play, Plus, Minus, X, Check, ChevronLeft, ChevronRight, ChevronDown, Trash2, Download, Upload, Share2,
  Printer, FileSpreadsheet, Save, Copy, MoreHorizontal, Volume2, VolumeX, Maximize, Minimize, MonitorPlay, Users,
  Settings2, Flag, RotateCcw, Pause, Square, Image, Music, Palette, LayoutGrid, Trophy, Lock, Sparkles, Info, Eye,
  Shuffle, Zap, Timer, CircleCheck, TriangleAlert, Gamepad2, Presentation, WifiOff, Shield, FolderOpen, Crown, Medal,
  // team icon packs (Plus)
  Cat, Dog, Bird, Fish, Rabbit, Squirrel, Turtle, Bug, Snail, Panda,
  Rocket, Orbit, Moon, Sun, Star, Satellite, Telescope, Globe, Sparkle, Atom,
  Pizza, Sandwich, Cookie, IceCreamCone, Croissant, Donut, Popcorn, CakeSlice, Cherry, Grape,
} from 'lucide';

export const ICONS = {
  back: ArrowLeft, play: Play, plus: Plus, minus: Minus, x: X, check: Check, left: ChevronLeft, right: ChevronRight,
  down: ChevronDown, trash: Trash2, download: Download, upload: Upload, share: Share2, print: Printer, csv: FileSpreadsheet,
  save: Save, copy: Copy, more: MoreHorizontal, volume: Volume2, mute: VolumeX, fullscreen: Maximize, exitFullscreen: Minimize,
  presenter: MonitorPlay, users: Users, settings: Settings2, flag: Flag, reset: RotateCcw, pause: Pause, stop: Square,
  image: Image, music: Music, palette: Palette, grid: LayoutGrid, trophy: Trophy, lock: Lock, sparkles: Sparkles, info: Info,
  eye: Eye, shuffle: Shuffle, zap: Zap, timer: Timer, ok: CircleCheck, warn: TriangleAlert, game: Gamepad2,
  stage: Presentation, offline: WifiOff, shield: Shield, folder: FolderOpen, crown: Crown, medal: Medal,
  cat: Cat, dog: Dog, bird: Bird, fish: Fish, rabbit: Rabbit, squirrel: Squirrel, turtle: Turtle, bug: Bug, snail: Snail, panda: Panda,
  rocket: Rocket, orbit: Orbit, moon: Moon, sun: Sun, star: Star, satellite: Satellite, telescope: Telescope, globe: Globe, sparkle: Sparkle, atom: Atom,
  pizza: Pizza, sandwich: Sandwich, cookie: Cookie, icecream: IceCreamCone, croissant: Croissant, donut: Donut, popcorn: Popcorn, cake: CakeSlice, cherry: Cherry, grape: Grape,
};

const NS = 'http://www.w3.org/2000/svg';

/** Build an <svg> for a named icon. Decorative by default (aria-hidden). */
export function icon(name, { size = 18, stroke = 2, label, className = '' } = {}) {
  const node = ICONS[name];
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', stroke); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', ('i ' + className).trim());
  if (label) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); } else svg.setAttribute('aria-hidden', 'true');
  if (node) for (const [tag, attrs] of node) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}
