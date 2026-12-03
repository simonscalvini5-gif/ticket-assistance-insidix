import type React from "react";
import {
  Archive, Award, BadgeCheck, Battery, Bell, Boxes, Building2, CalendarClock, CircleCheck, CircleHelp, CircleX, ClipboardList,
  Cog, Construction, Cpu, Database, Drill, Droplets, Factory, Fan, Flag, Flame, Forklift, Gauge, Hammer, HardHat, Hourglass,
  Layers, LifeBuoy, Lightbulb, Lock, Magnet, Microscope, MonitorCog, Package, Paintbrush, Plug, Printer, Recycle, Ruler, ScanLine,
  Scissors, ShieldAlert, ShieldCheck, Siren, Sparkles, Tag, Target, Thermometer, TrendingUp, Truck, Users, Wifi, Workflow, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";

/** Icônes proposées pour les types de demande (choix dans Paramètres › Listes). */
export const ICONS: Record<string, LucideIcon> = {
  factory: Factory,
  wrench: Wrench,
  cog: Cog,
  hammer: Hammer,
  drill: Drill,
  "badge-check": BadgeCheck,
  microscope: Microscope,
  ruler: Ruler,
  "scan-line": ScanLine,
  workflow: Workflow,
  "clipboard-list": ClipboardList,
  "monitor-cog": MonitorCog,
  cpu: Cpu,
  printer: Printer,
  wifi: Wifi,
  database: Database,
  "shield-alert": ShieldAlert,
  "shield-check": ShieldCheck,
  "hard-hat": HardHat,
  siren: Siren,
  flame: Flame,
  construction: Construction,
  "life-buoy": LifeBuoy,
  lightbulb: Lightbulb,
  sparkles: Sparkles,
  "trending-up": TrendingUp,
  target: Target,
  award: Award,
  zap: Zap,
  plug: Plug,
  battery: Battery,
  fan: Fan,
  thermometer: Thermometer,
  droplets: Droplets,
  magnet: Magnet,
  scissors: Scissors,
  paintbrush: Paintbrush,
  package: Package,
  boxes: Boxes,
  truck: Truck,
  forklift: Forklift,
  recycle: Recycle,
  layers: Layers,
  "building-2": Building2,
  users: Users,
  gauge: Gauge,
  bell: Bell,
  flag: Flag,
  tag: Tag,
  lock: Lock,
  hourglass: Hourglass,
  archive: Archive,
  "circle-check": CircleCheck,
  "circle-x": CircleX,
  "calendar-clock": CalendarClock,
  "circle-help": CircleHelp,
};

export const ICON_NAMES = Object.keys(ICONS);

export function DynamicIcon({
  name,
  className,
  strokeWidth = 1.75,
  style,
}: {
  name: string | null | undefined;
  className?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
}) {
  const Icon = (name && ICONS[name]) || CircleHelp;
  return <Icon className={className} strokeWidth={strokeWidth} style={style} aria-hidden />;
}
