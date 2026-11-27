type License = { fssaiLicenseNumber?: string; fssaiValidUntil?: string; fssaiVerified?: boolean };

export function validLicenseDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isFssaiLicensed(record: License, now = new Date()): boolean {
  const indiaToday = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  return record.fssaiVerified === true &&
    /^\d{14}$/.test(record.fssaiLicenseNumber ?? "") &&
    validLicenseDate(record.fssaiValidUntil ?? "") &&
    record.fssaiValidUntil! >= indiaToday;
}
