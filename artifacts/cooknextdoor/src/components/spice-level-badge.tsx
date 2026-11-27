export const SPICE_LEVELS = [
  { value: "None", label: "No chilli" },
  { value: "Mild", label: "Mild" },
  { value: "Medium", label: "Medium" },
  { value: "Hot", label: "Hot" },
  { value: "Extra hot", label: "Extra hot" },
] as const;

export function SpiceLevelBadge({ level }: { level?: string | null }) {
  if (!level) return null;
  const label = SPICE_LEVELS.find(option => option.value === level)?.label ?? level;
  return (
    <span className="inline-block rounded-md bg-secondary px-2 py-1 text-xs font-semibold text-secondary-foreground" aria-label={`Spice level: ${label}`}>
      Spice: {label}
    </span>
  );
}
