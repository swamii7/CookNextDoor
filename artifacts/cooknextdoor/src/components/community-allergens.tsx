export const COMMUNITY_ALLERGENS = ["Milk / dairy", "Peanuts", "Tree nuts", "Gluten / wheat", "Soy", "Egg", "Fish", "Shellfish", "Sesame", "Mustard"];

export function CommunityAllergens({ allergens }: { allergens?: string[] }) {
  return (
    <section aria-label="Allergen information" className="my-3 rounded-lg border border-border bg-background p-3 text-xs">
      <h4 className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-1 text-xs font-bold uppercase tracking-wide text-red-700 mb-2">Allergen information</h4>
      <p className={`break-words ${allergens?.length ? "font-semibold text-red-700" : ""}`}>{allergens?.length ? `Contains (reported by sharer): ${allergens.join(", ")}` : "Allergen information not provided."}</p>
      <p className="text-muted-foreground mt-1">Other allergens may be present through cross-contact. Confirm ingredients and preparation with the sharer before collecting.</p>
    </section>
  );
}
