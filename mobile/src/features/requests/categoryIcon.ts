import type { IconName } from '@/components/ui/Icon';

// Category names come from the database, so pick the icon by keyword.
const RULES: [RegExp, IconName][] = [
  [/alumin|aluminium|glass|window/i, 'window'],
  [/carpen|wood|furniture/i, 'carpenter'],
  [/cctv|security|surveillance/i, 'videocam'],
  [/construct|renovat|mason|brick/i, 'foundation'],
  [/paint|decorat/i, 'format-paint'],
  [/lock|key/i, 'lock'],
  [/garden|landscap|lawn/i, 'yard'],
  [/roof/i, 'roofing'],
  [/pest/i, 'pest-control'],
  [/electric/i, 'bolt'],
  [/plumb/i, 'plumbing'],
  [/hvac|\bac\b|a\/c|cool|heat/i, 'ac-unit'],
  [/appliance/i, 'local-laundry-service'],
  [/\bit\b|smart|network/i, 'laptop-mac'],
  [/auto|vehicle|\bcar\b/i, 'directions-car'],
  [/clean/i, 'cleaning-services'],
  [/other/i, 'more-horiz'],
];

export function categoryIcon(name: string): IconName {
  return RULES.find(([pattern]) => pattern.test(name))?.[1] ?? 'home-repair-service';
}
