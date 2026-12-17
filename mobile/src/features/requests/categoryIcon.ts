import type { IconName } from '@/components/ui/Icon';
import type { V2ServiceIconName } from '@/components/ui/v2Icons';

// Maps all 23 seeded service categories to V2 custom duotone SVG icons.
const RULES: [RegExp, V2ServiceIconName][] = [
  [/hvac|\bac\b|a\/c|cool|heat|refriger/i, 'hvac'],
  [/alumin|aluminium|glass|window/i, 'aluminium-glass'],
  [/appliance|fridge|washer/i, 'appliance-repair'],
  [/carpen|wood|furniture/i, 'carpentry'],
  [/cctv|security|surveillance/i, 'cctv-security'],
  [/clean/i, 'cleaning'],
  [/construct|renovat/i, 'construction-renovation'],
  [/electric/i, 'electrical'],
  [/event/i, 'event-services'],
  [/garden|landscap|lawn/i, 'gardening-landscaping'],
  [/interior|finish/i, 'interior-finishing'],
  [/\bit\b|computer|laptop/i, 'it-computer-repair'],
  [/lock|key/i, 'locksmith'],
  [/mason|tile|tiling|brick/i, 'masonry-tiling'],
  [/mov|transport|relocat/i, 'moving-transport'],
  [/network|internet|wifi/i, 'networking-internet'],
  [/paint|decorat/i, 'painting'],
  [/pest/i, 'pest-control'],
  [/plumb/i, 'plumbing'],
  [/roof|waterproof/i, 'roofing-waterproofing'],
  [/solar/i, 'solar-power'],
  [/auto|vehicle|\bcar\b/i, 'vehicle-repair'],
  [/weld|metal/i, 'welding-metalwork'],
];

export function categoryIcon(name: string): IconName {
  return RULES.find(([pattern]) => pattern.test(name))?.[1] ?? 'service-request';
}
