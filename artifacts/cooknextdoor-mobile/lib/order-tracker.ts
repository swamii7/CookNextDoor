/** Mirror of website lib/order-tracker.ts.
 * Step tracker model shared by the order pages (mirrored in the phone app's lib/order-tracker.ts).
 * Timestamps only ever come from the order's recorded status history; a step reached without a
 * recorded event shows no time. Nothing here is simulated.
 */
export type TrackerEvent = { status: string; at: string; note?: string | null };
export type TrackerStep = { key: string; label: string; state: 'done' | 'current' | 'upcoming'; at: string | null; note: string | null };
export type TrackerTerminal = { status: 'cancelled' | 'declined'; label: string; at: string | null; note: string | null };

export const TRACKER_FLOW = ['new', 'accepted', 'cooking', 'ready', 'completed'] as const;

export function trackerLabel(status: string, fulfillment: string = 'pickup') {
  const delivery = fulfillment === 'delivery';
  switch (status) {
    case 'new': return 'Placed';
    case 'accepted': return 'Accepted';
    case 'cooking': return 'Preparing';
    case 'ready': return delivery ? 'On its way' : 'Ready for pickup';
    case 'completed': return delivery ? 'Delivered' : 'Picked up';
    case 'cancelled': return 'Cancelled';
    case 'declined': return 'Declined by the cook';
    default: return status;
  }
}

export function buildTracker({ status, events = [], placedAt, fulfillment = 'pickup' }: {
  status: string; events?: TrackerEvent[]; placedAt?: string | null; fulfillment?: string;
}): { steps: TrackerStep[]; terminal: TrackerTerminal | null } {
  const last = (s: string) => [...events].reverse().find(e => e.status === s);
  const atOf = (s: string) => last(s)?.at ?? (s === 'new' ? placedAt ?? null : null);
  // Generic or boilerplate notes add nothing; real reasons (e.g. a cancellation reason) are kept.
  const noteOf = (s: string) => { const n = last(s)?.note?.trim(); return n && s !== 'new' && n !== 'Status updated' ? n : null; };
  const make = (s: string, state: TrackerStep['state']): TrackerStep =>
    ({ key: s, label: trackerLabel(s, fulfillment), state, at: state === 'upcoming' ? null : atOf(s), note: state === 'upcoming' ? null : noteOf(s) });

  if (status === 'cancelled' || status === 'declined') {
    // Show only the steps the history proves were reached, then the stop.
    let reached = 0;
    TRACKER_FLOW.forEach((s, i) => { if (events.some(e => e.status === s)) reached = Math.max(reached, i); });
    return {
      steps: TRACKER_FLOW.slice(0, reached + 1).map(s => make(s, 'done')),
      terminal: { status, label: trackerLabel(status, fulfillment), at: last(status)?.at ?? null, note: noteOf(status) },
    };
  }
  const idx = Math.max(0, TRACKER_FLOW.indexOf(status as (typeof TRACKER_FLOW)[number]));
  return {
    steps: TRACKER_FLOW.map((s, i) => make(s, i < idx || (i === idx && s === 'completed') ? 'done' : i === idx ? 'current' : 'upcoming')),
    terminal: null,
  };
}

export const HELP_TOPICS = [
  'Order not ready at pickup time',
  'Wrong or missing item',
  'Food quality issue',
  'Something else',
] as const;
