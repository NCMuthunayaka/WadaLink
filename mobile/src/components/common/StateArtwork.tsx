import React from 'react';
import V2SvgIcon from '@/components/ui/V2SvgIcon';
import { V2_STATUS_ARTWORK, type V2StatusArtworkKind } from './v2StatusArtwork';

const ALIAS_MAP = {
  bookings: 'no-bookings',
  messages: 'no-messages',
  results: 'no-results',
  submitted: 'request-submitted',
  error: 'error',
  pending: 'pending-approval',
  confirmed: 'booking-confirmed',
  completed: 'rental-completed',
  offline: 'offline',
  restricted: 'account-restricted',
  maintenance: 'maintenance',
  analysing: 'ai-analysing',
  overdue: 'overdue',
  missingPhoto: 'missing-photo',
} as const satisfies Record<string, V2StatusArtworkKind>;

export type StateArtworkKind = keyof typeof ALIAS_MAP | V2StatusArtworkKind;

/** Compact V2 status artwork SVG; adjacent heading conveys accessible meaning. */
export default function StateArtwork({ kind, size = 128 }: { kind: StateArtworkKind; size?: number }) {
  const key = (kind in ALIAS_MAP ? ALIAS_MAP[kind as keyof typeof ALIAS_MAP] : kind) as V2StatusArtworkKind;
  const spec = V2_STATUS_ARTWORK[key] ?? V2_STATUS_ARTWORK['no-results'];
  const height = Math.round((size * spec.height) / spec.width);
  return <V2SvgIcon spec={spec} width={size} height={height} style={{ alignSelf: 'center' }} />;
}
