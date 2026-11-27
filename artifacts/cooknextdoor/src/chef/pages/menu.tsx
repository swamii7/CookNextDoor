import { DISH_CATEGORIES, dishCategoryOf } from "@/lib/dish-category";
import { foodTypeOf, foodTypeFields, type FoodType } from "@/lib/food-preference";
import { currencyOf, formatMoney } from "@/lib/money";
import { useState } from "react";
import {
  useListChefDishes,
  useUpdateDish,
  useCreateDish,
  useDeleteDish,
  getListChefDishesQueryKey,
  type Dish,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, EyeOff, Trash2, UtensilsCrossed } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState, EmptyState } from "@/chef/components/states";
import { useToast } from "@/hooks/use-toast";
import { getImageUrl } from "@/chef/lib/image-helper";
import { money, CHEF_USD_INR_REFERENCE } from "@/chef/lib/api";
import { DishPhotoUploader } from "@/chef/components/dish-photo-uploader";
import { SPICE_LEVELS, SpiceLevelBadge } from "@/components/spice-level-badge";

export default function MenuPage() {
  return <ChefGate active="menu">{(id) => <Inner chefId={id} />}</ChefGate>;
}

const DEFAULT_IMAGE = "/images/dish-placeholder.svg";
const EMPTY = { name: "", description: "", price: "", cuisine: "", category: "Meals" as string, spiceLevel: "None", quantityAvailable: "", image: DEFAULT_IMAGE, published: false, currency: "INR", allergens: [] as string[], otherAllergens: "", preparationMinutes: "", portionSize: "", foodType: "unspecified" as FoodType, dietaryLabels: [] as string[], isVegan: false };
const COMMON_ALLERGENS = ["Milk / dairy", "Peanuts", "Tree nuts", "Gluten / wheat", "Soy", "Egg", "Fish", "Shellfish", "Sesame", "Mustard"];

function Inner({ chefId }: { chefId: number }) {
  const { data: dishes, isLoading, isError, refetch } = useListChefDishes(chefId, {
    query: { queryKey: getListChefDishesQueryKey(chefId) },
    request: { credentials: "include" },
  });
  const updateDish = useUpdateDish();
  const createDish = useCreateDish();
  const deleteDish = useDeleteDish();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Dish | null>(null);
  const [toDelete, setToDelete] = useState<Dish | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const [currencyError, setCurrencyError] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [photoPending, setPhotoPending] = useState(false);
  const [filter, setFilter] = useState<"all" | "live" | "draft">("all");

  const invalidate = () => queryClient.invalidateQueries({
    predicate: query => {
      const path = String(query.queryKey[0] ?? "");
      return path.startsWith("/api/dishes") || path === `/api/chefs/${chefId}` || path.startsWith(`/api/chefs/${chefId}/`);
    },
  });
  const fail = (title: string) => toast({ title, description: "Please try again.", variant: "destructive" });

  const togglePublish = (d: Dish) => {
    updateDish.mutate({ id: d.id, data: { published: !d.published } }, { onSuccess: invalidate, onError: () => fail("Couldn't change visibility") });
  };

  const toggleSoldOut = (d: Dish) => {
    const soldOut = d.quantityAvailable <= 0;
    const next = soldOut ? Math.max(d.quantityTotal || 0, 1) : 0;
    updateDish.mutate({ id: d.id, data: { quantityAvailable: next } }, { onSuccess: invalidate, onError: () => fail(soldOut ? "Couldn't restock" : "Couldn't mark sold out") });
  };

  const openNew = () => {
    if (photoPending) return;
    setEditing(null);
    setForm(EMPTY);
    setCurrencyTouched(false);
    setCurrencyError(false);
    setReviewOpen(false);
    setOpen(true);
  };
  const openEdit = (d: Dish) => {
    if (photoPending) return;
    setEditing(d);
    setForm({
      name: d.name,
      description: d.description || "",
      price: currencyOf(d) === "USD" ? (d.price * CHEF_USD_INR_REFERENCE.rate).toFixed(2) : d.price.toString(),
      cuisine: d.cuisine,
      category: dishCategoryOf(d),
      foodType: foodTypeOf(d),
      dietaryLabels: d.dietaryLabels ?? [],
      isVegan: d.isVegan || (d.dietaryLabels ?? []).some(label => label.trim().toLowerCase() === "vegan"),
      spiceLevel: d.spiceLevel || "None",
      quantityAvailable: d.quantityAvailable.toString(),
      image: d.image || DEFAULT_IMAGE,
      published: d.published,
      currency: "INR",
      allergens: (d.allergens ?? []).filter((a) => COMMON_ALLERGENS.includes(a)),
      otherAllergens: (d.allergens ?? []).filter((a) => !COMMON_ALLERGENS.includes(a)).join(", "),
      preparationMinutes: d.preparationMinutes != null ? String(d.preparationMinutes) : "",
      portionSize: d.portionSize ?? "",
    });
    setCurrencyTouched(true);
    setCurrencyError(false);
    setReviewOpen(false);
    setOpen(true);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    deleteDish.mutate({ id: toDelete.id }, {
      onSuccess: () => {
        invalidate();
        toast({ title: "Dish deleted" });
      },
      onError: () => fail("Couldn't delete dish"),
      onSettled: () => setToDelete(null),
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (photoPending) return;
    if (prepInvalid || form.portionSize.length > 1000) return;
    if (!Number.isFinite(Number(form.price)) || form.price.trim() === "" || Number(form.price) < 0) return;
    const repriced = !!editing && (parseFloat(form.price) || 0) !== editing.price;
    if (repriced && !currencyTouched) { setCurrencyError(true); return; }
    if (editing && currencyOf(editing) === "USD" && form.currency === "INR") {
      setReviewOpen(true);
      return;
    }
    save();
  };

  const save = (confirmed = false) => {
    if (editing && currencyOf(editing) === "USD" && form.currency === "INR" && !confirmed) return;
    const sendCurrency = !editing || currencyTouched;
    const data = {
      ...(confirmed && editing ? { repriceReview: { confirmed: true, originalPrice: editing.price, originalCurrency: "USD" as const } } : {}),
      ...(sendCurrency ? { currency: form.currency as "INR" | "USD" } : {}),
      chefId,
      name: form.name,
      description: form.description,
      price: parseFloat(form.price) || 0,
      cuisine: form.cuisine,
      category: dishCategoryOf({ category: form.category }),
      ...foodTypeFields(form.foodType, form.dietaryLabels, form.isVegan),
      spiceLevel: form.spiceLevel,
      quantityAvailable: parseInt(form.quantityAvailable, 10) || 0,
      image: form.image,
      allergens: Array.from(new Set([...form.allergens, ...form.otherAllergens.split(",").map((a) => a.trim()).filter(Boolean)])),
      preparationMinutes: form.preparationMinutes.trim() === "" ? null : Number(form.preparationMinutes),
      portionSize: form.portionSize.trim() === "" ? null : form.portionSize.trim(),
      published: form.published,
    };
    if (editing) {
      updateDish.mutate({ id: editing.id, data }, {
        onSuccess: () => { invalidate(); setReviewOpen(false); setOpen(false); toast({ title: "Dish saved" }); },
        onError: (error) => toast({ title: "Couldn't save dish", description: (error as { data?: { error?: string } }).data?.error ?? "Please try again.", variant: "destructive" }),
      });
    } else {
      createDish.mutate({ data }, {
        onSuccess: () => { invalidate(); setOpen(false); toast({ title: data.published ? "Dish published" : "Draft saved" }); },
        onError: () => fail("Couldn't create dish"),
      });
    }
  };

  const prepInvalid = form.preparationMinutes.trim() !== "" && !/^\d+$/.test(form.preparationMinutes.trim()) || (form.preparationMinutes.trim() !== "" && (Number(form.preparationMinutes) < 1 || Number(form.preparationMinutes) > 1440));
  const toggleAllergen = (a: string) => setForm({ ...form, allergens: form.allergens.includes(a) ? form.allergens.filter((x) => x !== a) : [...form.allergens, a] });

  if (isLoading) return <PageSkeleton cards={4} />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  const all = dishes ?? [];
  const live = all.filter((d) => d.published).length;
  const shown = all.filter((d) => (filter === "all" ? true : filter === "live" ? d.published : !d.published));
  const addBtn = (
    <button onClick={openNew} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground font-bold text-sm hover:bg-cnd-red-deep" data-testid="button-add-dish">
      <Plus className="w-4 h-4" /> New dish
    </button>
  );

  return (
    <>
      <PageHeader eyebrow="Menu" title="What's cooking" sub={`${live} live, ${all.length - live} in drafts.`} right={addBtn} />

      {all.length > 0 && (
        <div className="flex gap-1 p-1 bg-secondary/60 rounded-full w-fit mb-6">
          {(["all", "live", "draft"] as const).map((k) => (
            <button key={k} onClick={() => setFilter(k)} data-testid={`filter-${k}`} className={`px-4 py-1.5 rounded-full text-sm font-semibold capitalize ${filter === k ? "bg-card shadow-sm text-cnd-olive" : "text-muted-foreground"}`}>{k}</button>
          ))}
        </div>
      )}

      {all.length === 0 ? (
        <EmptyState icon={<UtensilsCrossed className="w-6 h-6" />} title="Your menu is empty" body="Add the first dish you'd be proud to hand over the fence. You can keep it as a draft until you're ready." action={addBtn} />
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground py-10 text-center">No dishes in this view.</p>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {shown.map((d) => (
            <article key={d.id} className="bg-card border border-border rounded-2xl overflow-hidden group" data-testid={`card-dish-${d.id}`}>
              <div className="aspect-[16/10] relative overflow-hidden bg-secondary">
                <img src={getImageUrl(d.image)} alt={d.name} className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${d.published ? "" : "grayscale-[60%] opacity-70"}`} />
                {!d.published && (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-cnd-ink/80 text-cnd-cream text-[11px] font-bold px-2 py-1 rounded-full"><EyeOff className="w-3 h-3" /> Draft</span>
                )}
                <div className="absolute top-3 right-3 flex gap-1.5">
                  <button onClick={() => openEdit(d)} aria-label="Edit" data-testid={`button-edit-${d.id}`} className="w-8 h-8 rounded-full bg-card/95 grid place-items-center hover:text-primary"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => setToDelete(d)} aria-label="Delete" data-testid={`button-delete-${d.id}`} className="w-8 h-8 rounded-full bg-card/95 grid place-items-center hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-lg font-semibold leading-tight">{d.name}</h3>
                  <span className="font-bold text-primary tabular-nums">{money(d.price, currencyOf(d))}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 mb-2">{d.cuisine} · {dishCategoryOf(d)}</p>
                <SpiceLevelBadge level={d.spiceLevel} />
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
                  <span className="flex items-center gap-2">
                    <span className={`text-xs ${d.quantityAvailable <= 0 ? "text-destructive font-bold" : "text-muted-foreground"}`}>{d.quantityAvailable <= 0 ? "Sold out" : `${d.quantityAvailable} portions available`}</span>
                    <button type="button" onClick={() => toggleSoldOut(d)} disabled={updateDish.isPending} className="text-[11px] font-bold px-2 py-1 rounded-full bg-secondary text-cnd-olive disabled:opacity-50" data-testid={`button-soldout-${d.id}`}>{d.quantityAvailable <= 0 ? "Restock" : "Sold out"}</button>
                  </span>
                  <label className="flex items-center gap-2 text-[11px] uppercase font-bold text-muted-foreground">
                    {d.published ? "Live" : "Draft"}
                    <Switch checked={d.published} onCheckedChange={() => togglePublish(d)} data-testid={`switch-publish-${d.id}`} />
                  </label>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(value) => { if (!reviewOpen && !updateDish.isPending && !photoPending) setOpen(value); }}>
        <DialogContent onInteractOutside={(event) => { if (reviewOpen || photoPending) event.preventDefault(); }} onEscapeKeyDown={(event) => { if (photoPending) event.preventDefault(); }} className="max-w-[520px] w-[92vw] max-h-[90vh] overflow-y-auto p-7 rounded-3xl bg-card">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl text-cnd-olive">{editing ? "Edit dish" : "New dish"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4 mt-2">
            <DishPhotoUploader key={editing?.id ?? "new"} value={form.image} placeholder={DEFAULT_IMAGE} onChange={(image) => setForm((f) => ({ ...f, image }))} onPendingChange={setPhotoPending} />
            <Field label="Name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-background" data-testid="input-dish-name" /></Field>
            <Field label="Description"><Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="bg-background resize-none" rows={3} data-testid="input-dish-description" /></Field>
            <fieldset>
              <legend className="text-sm font-semibold mb-1.5">Currency</legend>
              <div className="grid grid-cols-2 gap-2 p-1 bg-secondary/60 rounded-xl" role="radiogroup">
                {([{ v: "INR", l: "Indian rupee (₹)" }]).map((o) => (
                  <button key={o.v} type="button" role="radio" aria-checked={form.currency === o.v && (currencyTouched || !editing)} onClick={() => {
                    setForm({ ...form, currency: o.v, price: editing && currencyOf(editing) === "USD" && form.currency !== o.v
                      ? (o.v === "INR" ? (editing.price * CHEF_USD_INR_REFERENCE.rate).toFixed(2) : editing.price.toString())
                      : form.price });
                    setCurrencyTouched(true); setCurrencyError(false);
                  }} data-testid={`option-currency-${o.v}`} className={`rounded-lg px-3 py-2 text-sm font-bold text-left ${form.currency === o.v ? "bg-card shadow-sm text-cnd-olive" : "text-muted-foreground"}`}>{o.l}</button>
                ))}
              </div>
              <p className={`text-xs mt-1 ${currencyError ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                {currencyError ? "Confirm the rupee price before saving." : "All menu prices are entered in Indian rupees."}
              </p>
            </fieldset>
            {editing && currencyOf(editing) === "USD" && (
              <div className="rounded-xl bg-secondary/60 p-3 text-sm space-y-1" data-testid="reprice-estimate">
                <p>Previous price in rupees: <strong>{money(editing.price, "USD")}</strong></p>
                <p className="text-xs text-muted-foreground">Converted estimate using the reference from {CHEF_USD_INR_REFERENCE.date}. <a className="underline" href={CHEF_USD_INR_REFERENCE.source} target="_blank" rel="noreferrer">Rate source</a>. Edit the final rupee price, then review before saving. Past orders stay unchanged.</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field label={`${editing && currencyOf(editing) === "USD" && form.currency === "INR" ? "Final price" : "Price"} (${form.currency})`}><Input required type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="bg-background" data-testid="input-dish-price" />
              </Field>
              <Field label="Portions available"><Input required type="number" min="0" value={form.quantityAvailable} onChange={(e) => setForm({ ...form, quantityAvailable: e.target.value })} className="bg-background" data-testid="input-dish-quantity" /></Field>
            </div>
            <Field label="Food preference">
              <div className="block text-sm mb-3">
                <select aria-label="Food preference" className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm mt-1" value={form.foodType} onChange={e => setForm({ ...form, foodType: e.target.value as FoodType })}>
                  <option value="unspecified">Not specified</option>
                  <option value="veg">Veg</option>
                  <option value="non-veg">Non-Veg</option>
                </select>
                <span className="block text-xs text-muted-foreground mt-1">Veg excludes meat, fish and eggs. Unspecified dishes appear only under All food.</span>
              </div>
            </Field>
            <Field label="Food category">
              <select aria-label="Food category" className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} data-testid="select-dish-category">
                {DISH_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <p className="text-xs text-muted-foreground mt-1">Customers can filter by this alongside cuisine.</p>
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Cuisine"><Input required value={form.cuisine} onChange={(e) => setForm({ ...form, cuisine: e.target.value })} className="bg-background" data-testid="input-dish-cuisine" /></Field>
              <Field label="Chilli / spice level">
                <select aria-label="Chilli / spice level" className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={form.spiceLevel} onChange={(e) => setForm({ ...form, spiceLevel: e.target.value })} data-testid="select-dish-spice">
                  {!SPICE_LEVELS.some(option => option.value === form.spiceLevel) && <option value={form.spiceLevel}>{form.spiceLevel}</option>}
                  {SPICE_LEVELS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <p className="text-xs text-muted-foreground mt-1">How much chilli heat does this dish have?</p>
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Preparation time (minutes)">
                <Input type="number" inputMode="numeric" min="1" max="1440" step="1" placeholder="Optional, e.g. 45" value={form.preparationMinutes} onChange={(e) => setForm({ ...form, preparationMinutes: e.target.value })} className="bg-background" aria-invalid={prepInvalid} data-testid="input-dish-prep-minutes" />
                <p className={`text-xs mt-1 ${prepInvalid ? "text-destructive font-semibold" : "text-muted-foreground"}`}>{prepInvalid ? "Use a whole number from 1 to 1440." : "Leave blank if it varies."}</p>
              </Field>
            </div>
            <Field label="Portion size">
              <Textarea maxLength={1000} rows={3} placeholder="e.g. Serves 2 · about 500 g · 2 rotis + 1 bowl dal" value={form.portionSize} onChange={(e) => setForm({ ...form, portionSize: e.target.value })} className="bg-background resize-none" data-testid="input-dish-portion" />
              <p className="text-xs text-muted-foreground mt-1 text-right tabular-nums">{form.portionSize.length}/1000</p>
            </Field>
            <fieldset>
              <legend className="text-sm font-semibold mb-1.5">Allergens</legend>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                {COMMON_ALLERGENS.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={form.allergens.includes(a)} onChange={() => toggleAllergen(a)} className="accent-[hsl(var(--primary))] w-4 h-4" data-testid={`checkbox-allergen-${a}`} />
                    {a}
                  </label>
                ))}
              </div>
              <Input placeholder="Other allergens, comma separated" value={form.otherAllergens} onChange={(e) => setForm({ ...form, otherAllergens: e.target.value })} className="bg-background mt-2" data-testid="input-dish-other-allergens" />
              <p className="text-xs text-muted-foreground mt-1">Ticking nothing doesn't mean allergen-free — customers will see "not provided". Home kitchens may handle other allergens.</p>
            </fieldset>
            <fieldset className="pt-1">
              <legend className="text-sm font-semibold mb-1.5">Visibility</legend>
              <div className="grid grid-cols-2 gap-2 p-1 bg-secondary/60 rounded-xl">
                {[{ v: false, l: "Save as draft", d: "Hidden from neighbours" }, { v: true, l: "Publish", d: "Live on your menu" }].map((o) => (
                  <button key={o.l} type="button" onClick={() => setForm({ ...form, published: o.v })} aria-pressed={form.published === o.v} data-testid={o.v ? "option-publish" : "option-draft"} className={`text-left rounded-lg px-3 py-2 ${form.published === o.v ? "bg-card shadow-sm text-cnd-olive" : "text-muted-foreground"}`}>
                    <span className="block text-sm font-bold">{o.l}</span>
                    <span className="block text-[11px]">{o.d}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="flex gap-3 pt-3">
              <button type="button" disabled={photoPending} onClick={() => setOpen(false)} className="flex-1 disabled:opacity-50 py-3 rounded-xl border border-border font-semibold hover:bg-secondary/60" data-testid="button-cancel-dish">Cancel</button>
              <button type="submit" disabled={photoPending || prepInvalid || updateDish.isPending || createDish.isPending} className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-bold hover:bg-cnd-red-deep disabled:opacity-50" data-testid="button-save-dish">
                {photoPending ? "Uploading photo..." : updateDish.isPending || createDish.isPending ? "Saving..." : editing && currencyOf(editing) === "USD" && form.currency === "INR" ? "Review INR price" : editing ? (form.published ? "Save and publish" : "Save as draft") : form.published ? "Publish dish" : "Save draft"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={reviewOpen} onOpenChange={(value) => !updateDish.isPending && setReviewOpen(value)}>
        <AlertDialogContent className="rounded-3xl bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm rupee price for {editing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Previous price in rupees (estimate): {money(editing?.price, "USD")}.
              {" "}Final menu price: {formatMoney(Number(form.price), "INR")} INR.
              {" "}This saves the amount and currency together for future purchases only. Past orders and payments will not change.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateDish.isPending} data-testid="button-cancel-reprice">Back to editing</AlertDialogCancel>
            <AlertDialogAction disabled={updateDish.isPending} onClick={(event) => { event.preventDefault(); save(true); }} data-testid="button-confirm-reprice">
              {updateDish.isPending ? "Saving..." : "Confirm and save INR price"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="rounded-3xl bg-card">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-serif text-xl">Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the dish from your menu for good. Past orders keep their record.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="button-confirm-delete">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-sm font-semibold mb-1.5 block">{label}</label>
      {children}
    </div>
  );
}
