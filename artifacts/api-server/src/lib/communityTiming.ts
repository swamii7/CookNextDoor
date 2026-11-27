/** Old clients may omit timing; all supplied windows must be valid instants. */
export function communityTiming(
  input: { readyAt?: string | Date; endsAt?: string | Date },
  now = Date.now(),
): { readyAt: Date | null; endsAt: Date | null } {
  const readyAt = input.readyAt ? new Date(input.readyAt) : null;
  const endsAt = input.endsAt ? new Date(input.endsAt) : null;
  if ((readyAt && !Number.isFinite(readyAt.getTime())) ||
      (endsAt && !Number.isFinite(endsAt.getTime()))) {
    throw new Error("Choose valid ready and pickup end times.");
  }
  if (readyAt && !endsAt) {
    throw new Error("Choose a pickup end time for scheduled food.");
  }
  if (endsAt && endsAt.getTime() <= now) {
    throw new Error("Pickup must end in the future.");
  }
  if (readyAt && endsAt && readyAt.getTime() >= endsAt.getTime()) {
    throw new Error("Pickup must end after the food is ready.");
  }
  return { readyAt, endsAt };
}
