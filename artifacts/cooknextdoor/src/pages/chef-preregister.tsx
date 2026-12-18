import { LegalLinks } from "@/components/legal-links";
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import {
  useCreateChefPreregistration,
  type ChefPreregistrationError,
  type ChefPreregistrationInput,
} from "@workspace/api-client-react";
import { BrandLogo } from "@/components/brand-logo";

const CITIES = ["Mumbai", "Navi Mumbai", "Thane", "Panvel", "Other"] as const;
const FOOD_TYPES = [
  { value: "veg", label: "Veg" },
  { value: "non_veg", label: "Non-Veg" },
  { value: "both", label: "Both" },
] as const;
const YES_NO = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }] as const;
const PRICE_RANGES = [
  { value: "below_100", label: "Below ₹100" }, { value: "100_150", label: "₹100–₹150" }, { value: "150_200", label: "₹150–₹200" },
  { value: "200_300", label: "₹200–₹300" }, { value: "above_300", label: "Above ₹300" },
] as const;
const DAILY_ORDERS = [{ value: "1_5", label: "1–5" }, { value: "6_10", label: "6–10" }, { value: "11_20", label: "11–20" }, { value: "20_plus", label: "More than 20" }] as const;
const WORKING_HOURS = [
  { value: "morning", label: "Morning", hint: "7–11 AM" }, { value: "afternoon", label: "Afternoon", hint: "11 AM–3 PM" },
  { value: "evening", label: "Evening", hint: "3–7 PM" }, { value: "night", label: "Night", hint: "7–11 PM" },
] as const;
const FSSAI = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "applied", label: "Applied, awaiting" }] as const;
const DELIVERY = [{ value: "pickup", label: "Customer pickup" }, { value: "self_delivery", label: "Self-delivery" }, { value: "both", label: "Both" }] as const;
const INTEREST = [
  { value: "yes", label: "Yes, definitely" }, { value: "interested", label: "Interested, would like to know more" }, { value: "maybe", label: "Maybe, need more details" },
] as const;
const POINTS = ["You set your menu and prices", "Customers pick up from your kitchen", "Free to pre-register"];
const TITLE = "Pre-register as a home chef · Cook Next Door";
const DESCRIPTION = "Home chefs in Mumbai, Navi Mumbai and Panvel: pre-register with Cook Next Door and we'll contact you before launch.";

type YesNo = "" | "yes" | "no";
type Form = {
  fullName: string; mobile: string; email: string; age: string; locality: string; pincode: string; city: string;
  cuisines: string; foodType: string; sellsHomemadeFood: YesNo;
  menuItems: string; priceRange: string;
  dailyOrders: string; workingHours: string[];
  fssaiStatus: string; fssaiNumber: string; deliveryPreference: string;
  soldOnlineBefore: YesNo; previousPlatform: string; interest: string; onboardingCall: YesNo;
  consent: boolean; website: string;
};
const EMPTY: Form = {
  fullName: "", mobile: "", email: "", age: "", locality: "", pincode: "", city: "", cuisines: "", foodType: "", sellsHomemadeFood: "",
  menuItems: "", priceRange: "", dailyOrders: "", workingHours: [], fssaiStatus: "", fssaiNumber: "", deliveryPreference: "",
  soldOnlineBefore: "", previousPlatform: "", interest: "", onboardingCall: "", consent: false, website: "",
};
type Errors = Partial<Record<keyof Form, string>>;
/** Page order, used to find and scroll to the first invalid field. */
const FIELD_ORDER: (keyof Form)[] = [
  "fullName", "mobile", "email", "age", "locality", "pincode", "city", "cuisines", "foodType", "sellsHomemadeFood",
  "menuItems", "priceRange", "dailyOrders", "workingHours", "fssaiStatus", "fssaiNumber", "deliveryPreference",
  "soldOnlineBefore", "previousPlatform", "interest", "onboardingCall", "consent",
];

/** Same rules as the server, so most mistakes are caught before sending. */
function validate(f: Form): Errors {
  const e: Errors = {};
  const name = f.fullName.trim();
  if (name.length < 2) e.fullName = "Enter your full name";
  else if (name.length > 80) e.fullName = "Name must be 80 characters or fewer";
  if (!/^[6-9]\d{9}$/.test(f.mobile)) e.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9";
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = "Enter a valid email or leave it blank";
  const age = Number(f.age);
  if (!f.age.trim()) e.age = "Enter your age";
  else if (!Number.isInteger(age)) e.age = "Enter your age in whole years";
  else if (age < 18) e.age = "You must be 18 or older";
  else if (age > 100) e.age = "Enter an age between 18 and 100";
  if (f.locality.trim().length < 2) e.locality = "Enter your locality or area";
  if (!/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = "Enter a 6-digit PIN code";
  if (!f.city) e.city = "Choose a city";
  const c = f.cuisines.trim();
  if (c.length < 2) e.cuisines = "Tell us what you specialise in";
  else if (c.length > 200) e.cuisines = "Keep it to 200 characters or fewer";
  if (!f.foodType) e.foodType = "Choose Veg, Non-Veg or Both";
  if (!f.sellsHomemadeFood) e.sellsHomemadeFood = "Choose Yes or No";
  const items = f.menuItems.trim();
  if (items.length < 2) e.menuItems = "Tell us which food items you'd like to sell";
  else if (items.length > 500) e.menuItems = "Keep it to 500 characters or fewer";
  if (!f.priceRange) e.priceRange = "Choose a price range";
  if (!f.dailyOrders) e.dailyOrders = "Choose how many orders a day";
  if (f.workingHours.length === 0) e.workingHours = "Choose at least one working time";
  if (!f.fssaiStatus) e.fssaiStatus = "Choose your FSSAI status";
  if (f.fssaiStatus === "yes" && !/^\d{14}$/.test(f.fssaiNumber)) e.fssaiNumber = "Enter your 14-digit FSSAI registration/licence number";
  if (!f.deliveryPreference) e.deliveryPreference = "Choose how customers receive orders";
  if (!f.soldOnlineBefore) e.soldOnlineBefore = "Choose Yes or No";
  const platform = f.previousPlatform.trim();
  if (f.soldOnlineBefore === "yes" && !platform) e.previousPlatform = "Enter the platform name";
  else if (platform.length > 100) e.previousPlatform = "Platform name must be 100 characters or fewer";
  if (!f.interest) e.interest = "Choose your interest";
  if (!f.onboardingCall) e.onboardingCall = "Choose Yes or No";
  if (!f.consent) e.consent = "Please agree so we can contact you";
  return e;
}

/** Keeps only digits; drops a pasted +91 / 0 prefix so the field holds the 10-digit number. */
function cleanMobile(v: string): string {
  let d = v.replace(/\D/g, "");
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
}

const formatMobile = (m: string) => `+91 ${m.slice(0, 5)} ${m.slice(5)}`;

function useDocumentMeta() {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = TITLE;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !meta;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    const prevDesc = meta.content;
    meta.content = DESCRIPTION;
    return () => {
      document.title = prevTitle;
      if (created) meta?.remove(); else if (meta) meta.content = prevDesc;
    };
  }, []);
}

const inputCls = (bad?: string) =>
  `w-full h-12 rounded-xl border bg-cnd-surface px-3.5 text-[16px] text-cnd-ink placeholder:text-cnd-ink-soft/70 outline-none transition-colors focus:border-cnd-olive focus:ring-2 focus:ring-cnd-olive/20 ${bad ? "border-destructive" : "border-cnd-line"}`;

function Field({ id, label, optional, error, hint, children }: { id: string; label: string; optional?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-cnd-ink mb-1.5">
        {label}{optional ? <span className="font-normal text-cnd-ink-soft"> (optional)</span> : <span className="text-cnd-red" aria-hidden="true"> *</span>}
      </label>
      {hint && <p className="-mt-1 mb-1.5 text-xs text-cnd-ink-soft">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="mt-1 text-[13px] font-medium text-destructive" data-testid={`error-${id}`}>{error}</p>}
    </div>
  );
}

type Option = { value: string; label: string; hint?: string };

/** Compact pill choices. Single choice renders as a radiogroup; `multi` renders toggle buttons. */
function Choice({ id, label, options, value, onChange, error, layout = "wrap", multi }: {
  id: string; label: string; options: readonly Option[]; value: string | string[]; onChange: (v: string) => void;
  error?: string; layout?: "wrap" | "segmented" | "stack"; multi?: boolean;
}) {
  const selected = (v: string) => (Array.isArray(value) ? value.includes(v) : value === v);
  const box = layout === "segmented"
    ? `grid gap-1 rounded-xl border p-1 bg-cnd-surface ${options.length === 2 ? "grid-cols-2" : "grid-cols-3"} ${error ? "border-destructive" : "border-cnd-line"}`
    : layout === "stack" ? "grid gap-2" : multi ? "grid grid-cols-2 gap-2" : "flex flex-wrap gap-2";
  const pill = (on: boolean) => layout === "segmented"
    ? `min-h-10 rounded-lg px-2 py-1.5 text-sm font-semibold leading-tight transition-colors ${on ? "bg-cnd-olive text-white shadow-sm" : "text-cnd-ink hover:bg-cnd-pistachio/60"}`
    : `min-h-10 rounded-xl border px-3.5 py-2 text-sm font-semibold leading-tight transition-colors ${layout === "stack" || multi ? "text-left" : ""} ${
      on ? "border-cnd-olive bg-cnd-olive text-white shadow-sm" : `bg-cnd-surface text-cnd-ink hover:bg-cnd-pistachio/60 ${error ? "border-destructive" : "border-cnd-line"}`}`;
  return (
    <div role={multi ? "group" : "radiogroup"} aria-labelledby={`${id}-label`} aria-describedby={error ? `${id}-error` : undefined} aria-invalid={error ? true : undefined}>
      <p id={`${id}-label`} className="block text-sm font-semibold text-cnd-ink mb-1.5">
        {label}<span className="text-cnd-red" aria-hidden="true"> *</span>
        {multi && <span className="font-normal text-cnd-ink-soft"> (choose all that apply)</span>}
      </p>
      <div id={id} tabIndex={-1} className={`${box} outline-none`}>
        {options.map(o => {
          const on = selected(o.value);
          return (
            <button key={o.value} type="button" role={multi ? undefined : "radio"} aria-checked={multi ? undefined : on} aria-pressed={multi ? on : undefined}
              onClick={() => onChange(o.value)} className={pill(on)} data-testid={`${id}-${o.value}`}>
              {multi && <span aria-hidden="true" className={`mr-1.5 inline-grid h-4 w-4 place-items-center rounded border align-[-2px] ${on ? "border-white bg-white text-cnd-olive" : "border-cnd-line"}`}>{on && <Check className="h-3 w-3" strokeWidth={3} />}</span>}
              {o.label}
              {o.hint && <span className={`block text-xs font-medium ${multi ? "pl-[22px]" : ""} ${on ? "text-white/85" : "text-cnd-ink-soft"}`}>{o.hint}</span>}
            </button>
          );
        })}
      </div>
      {error && <p id={`${id}-error`} className="mt-1 text-[13px] font-medium text-destructive" data-testid={`error-${id}`}>{error}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-cnd-line pt-5 first:border-t-0 first:pt-0 min-w-0">
      <legend className="float-left w-full pb-1 text-xs font-bold uppercase tracking-[0.12em] text-cnd-olive">{title}</legend>
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}

/** Scrolls the first invalid field (in page order) into view and focuses it. */
function focusFirst(errors: Errors) {
  const first = FIELD_ORDER.find(k => errors[k]);
  if (!first) return false;
  const el = document.getElementById(first);
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
  el?.focus({ preventScroll: true });
  return true;
}

export default function ChefPreregisterPage() {
  useDocumentMeta();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<null | { status: "registered" | "already_registered"; name: string; mobile: string }>(null);
  const [failure, setFailure] = useState("");
  const mutation = useCreateChefPreregistration();

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm(f => ({ ...f, [key]: value }));
    if (errors[key]) setErrors(e => ({ ...e, [key]: undefined }));
  };
  const aria = (key: keyof Form) => ({ "aria-invalid": errors[key] ? true : undefined, "aria-describedby": errors[key] ? `${key}-error` : undefined });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mutation.isPending) return;
    setFailure("");
    const found = validate(form);
    setErrors(found);
    if (focusFirst(found)) return;
    type In = ChefPreregistrationInput;
    const data: In = {
      fullName: form.fullName.trim(), mobile: form.mobile, email: form.email.trim() || undefined, age: Number(form.age),
      locality: form.locality.trim(), pincode: form.pincode, city: form.city as In["city"],
      cuisines: form.cuisines.trim(), foodType: form.foodType as In["foodType"], sellsHomemadeFood: form.sellsHomemadeFood === "yes",
      menuItems: form.menuItems.trim(), priceRange: form.priceRange as In["priceRange"],
      dailyOrders: form.dailyOrders as In["dailyOrders"], workingHours: form.workingHours as In["workingHours"],
      fssaiStatus: form.fssaiStatus as In["fssaiStatus"], fssaiNumber: form.fssaiStatus === "yes" ? form.fssaiNumber : null,
      deliveryPreference: form.deliveryPreference as In["deliveryPreference"],
      soldOnlineBefore: form.soldOnlineBefore === "yes", previousPlatform: form.soldOnlineBefore === "yes" ? form.previousPlatform.trim() : null,
      interest: form.interest as In["interest"], onboardingCall: form.onboardingCall === "yes",
      consent: true, website: form.website,
    };
    mutation.mutate({ data }, {
      onSuccess: (res) => {
        setResult({ status: res.status, name: data.fullName.split(/\s+/)[0], mobile: data.mobile });
        window.scrollTo({ top: 0 });
      },
      onError: (err) => {
        const { status, data: body } = (err ?? {}) as { status?: number; data?: ChefPreregistrationError | null };
        if (status === 400) {
          const fields = body?.fields ?? {};
          setErrors(fields as Errors);
          setFailure("Please check the highlighted details.");
          requestAnimationFrame(() => focusFirst(fields as Errors));
        } else if (status === 429) {
          setFailure("Too many attempts from this connection. Please wait a few minutes and try again.");
        } else {
          setFailure("We couldn't send your details. Check your connection and try again.");
        }
      },
    });
  };

  return (
    <div className="min-h-[100dvh] bg-cnd-cream text-cnd-ink">
      <main className="mx-auto w-full max-w-[520px] px-4 py-6 sm:py-10">
        <header className="text-center">
          <BrandLogo full className="mx-auto w-28 sm:w-32 h-auto" />
          <h1 className="mt-4 font-serif text-[28px] sm:text-[34px] leading-tight font-semibold text-cnd-olive">
            Cook from home. Earn from your kitchen.
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-cnd-ink-soft">
            Cook Next Door is launching soon in Mumbai, Navi Mumbai and Panvel. Pre-register and we'll contact you before launch.
          </p>
          <ul className="mt-4 flex flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-4">
            {POINTS.map(p => (
              <li key={p} className="flex items-center gap-1.5 text-[13px] font-medium text-cnd-ink">
                <span className="grid h-4 w-4 place-items-center rounded-full bg-cnd-pistachio text-cnd-olive"><Check className="h-3 w-3" aria-hidden="true" /></span>{p}
              </li>
            ))}
          </ul>
        </header>

        <section className="mt-6 rounded-2xl border border-cnd-line bg-card p-5 sm:p-7 shadow-[0_18px_50px_rgba(42,36,32,0.08)]">
          {result ? (
            <div role="status" className="py-6 text-center" data-testid="prereg-success">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-cnd-pistachio text-cnd-olive"><Check className="h-6 w-6" aria-hidden="true" /></div>
              {result.status === "registered" ? (
                <>
                  <h2 className="mt-4 font-serif text-2xl font-semibold text-cnd-olive">Thank you, {result.name}!</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-cnd-ink-soft">
                    You're on the list. We'll contact you on <span className="font-semibold text-cnd-ink whitespace-nowrap">{formatMobile(result.mobile)}</span> before launch.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-4 font-serif text-2xl font-semibold text-cnd-olive">Already registered</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-cnd-ink-soft">This number is already registered. We'll be in touch.</p>
                </>
              )}
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="space-y-5" aria-label="Chef pre-registration">
              <Section title="Personal details">
                <Field id="fullName" label="Full name" error={errors.fullName}>
                  <input id="fullName" autoComplete="name" maxLength={80} value={form.fullName} onChange={e => set("fullName", e.target.value)}
                    className={inputCls(errors.fullName)} {...aria("fullName")} data-testid="input-fullName" />
                </Field>

                <Field id="mobile" label="Mobile number (WhatsApp number)" error={errors.mobile}>
                  <div className={`flex h-12 items-stretch overflow-hidden rounded-xl border bg-cnd-surface focus-within:border-cnd-olive focus-within:ring-2 focus-within:ring-cnd-olive/20 ${errors.mobile ? "border-destructive" : "border-cnd-line"}`}>
                    <span className="grid place-items-center border-r border-cnd-line bg-cnd-pistachio/50 px-3 text-[15px] font-semibold text-cnd-ink" aria-hidden="true">+91</span>
                    <input id="mobile" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit WhatsApp number" value={form.mobile}
                      onChange={e => set("mobile", cleanMobile(e.target.value))} aria-label="Mobile number (WhatsApp number), 10 digits after +91"
                      className="min-w-0 flex-1 bg-transparent px-3 text-[16px] tracking-wide outline-none placeholder:text-cnd-ink-soft/70" {...aria("mobile")} data-testid="input-mobile" />
                  </div>
                </Field>

                <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
                  <Field id="email" label="Email address" optional error={errors.email}>
                    <input id="email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={e => set("email", e.target.value)}
                      className={inputCls(errors.email)} {...aria("email")} data-testid="input-email" />
                  </Field>
                  <Field id="age" label="Age" error={errors.age}>
                    <input id="age" type="number" inputMode="numeric" min={18} max={100} step={1} value={form.age}
                      onChange={e => set("age", e.target.value.replace(/\D/g, "").slice(0, 3))} className={inputCls(errors.age)} {...aria("age")} data-testid="input-age" />
                  </Field>
                </div>

                <Field id="locality" label="Residential area / locality" error={errors.locality}>
                  <input id="locality" autoComplete="address-level3" maxLength={120} placeholder="e.g. Kharghar Sector 12" value={form.locality}
                    onChange={e => set("locality", e.target.value)} className={inputCls(errors.locality)} {...aria("locality")} data-testid="input-locality" />
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field id="pincode" label="PIN code" error={errors.pincode}>
                    <input id="pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode}
                      onChange={e => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} className={inputCls(errors.pincode)} {...aria("pincode")} data-testid="input-pincode" />
                  </Field>
                  <Field id="city" label="City" error={errors.city}>
                    <select id="city" value={form.city} onChange={e => set("city", e.target.value)}
                      className={`${inputCls(errors.city)} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%236E6157%22 stroke-width=%222.5%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-8 ${form.city ? "" : "text-cnd-ink-soft/70"}`}
                      {...aria("city")} data-testid="select-city">
                      <option value="" disabled>Select</option>
                      {CITIES.map(c => <option key={c} value={c} className="text-cnd-ink">{c}</option>)}
                    </select>
                  </Field>
                </div>
              </Section>

              <Section title="Kitchen and cooking details">
                <Field id="cuisines" label="What type of food do you specialise in?" error={errors.cuisines}>
                  <input id="cuisines" maxLength={200} placeholder="e.g. Maharashtrian thali, Gujarati snacks, biryani" value={form.cuisines}
                    onChange={e => set("cuisines", e.target.value)} className={inputCls(errors.cuisines)} {...aria("cuisines")} data-testid="input-cuisines" />
                </Field>
                <Choice id="foodType" label="Veg / Non-Veg" layout="segmented" options={FOOD_TYPES} value={form.foodType} onChange={v => set("foodType", v)} error={errors.foodType} />
                <Choice id="sellsHomemadeFood" label="Do you currently prepare homemade food for selling?" layout="segmented" options={YES_NO}
                  value={form.sellsHomemadeFood} onChange={v => set("sellsHomemadeFood", v as YesNo)} error={errors.sellsHomemadeFood} />
              </Section>

              <Section title="Menu and pricing">
                <Field id="menuItems" label="What food items would you like to sell through Cook Next Door?" error={errors.menuItems}>
                  <textarea id="menuItems" rows={3} maxLength={500} placeholder="e.g. Poha, veg thali, chicken biryani, modak" value={form.menuItems}
                    onChange={e => set("menuItems", e.target.value)} className={`${inputCls(errors.menuItems)} h-auto min-h-[84px] py-2.5 resize-y`} {...aria("menuItems")} data-testid="input-menuItems" />
                  <p className="mt-1 text-right text-xs text-cnd-ink-soft" aria-hidden="true">{form.menuItems.length}/500</p>
                </Field>
                <Choice id="priceRange" label="What is your approximate price range per meal?" options={PRICE_RANGES}
                  value={form.priceRange} onChange={v => set("priceRange", v)} error={errors.priceRange} />
              </Section>

              <Section title="Availability">
                <Choice id="dailyOrders" label="How many orders can you comfortably prepare in a day?" options={DAILY_ORDERS}
                  value={form.dailyOrders} onChange={v => set("dailyOrders", v)} error={errors.dailyOrders} />
                <Choice id="workingHours" label="What are your preferred working hours?" multi options={WORKING_HOURS} value={form.workingHours}
                  onChange={v => set("workingHours", form.workingHours.includes(v) ? form.workingHours.filter(h => h !== v) : WORKING_HOURS.map(h => h.value).filter(h => h === v || form.workingHours.includes(h)))}
                  error={errors.workingHours} />
              </Section>

              <Section title="Delivery and food safety">
                <Choice id="fssaiStatus" label="Do you have an FSSAI registration/licence?" layout="segmented" options={FSSAI}
                  value={form.fssaiStatus} onChange={v => { set("fssaiStatus", v); if (v !== "yes") { set("fssaiNumber", ""); setErrors(e => ({ ...e, fssaiNumber: undefined })); } }} error={errors.fssaiStatus} />
                {form.fssaiStatus === "yes" && (
                  <Field id="fssaiNumber" label="FSSAI registration/licence number" hint="14 digits, as printed on your certificate." error={errors.fssaiNumber}>
                    <input id="fssaiNumber" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="14-digit number" value={form.fssaiNumber}
                      onChange={e => set("fssaiNumber", e.target.value.replace(/\D/g, "").slice(0, 14))} className={`${inputCls(errors.fssaiNumber)} tracking-wide`} {...aria("fssaiNumber")} data-testid="input-fssaiNumber" />
                  </Field>
                )}
                <Choice id="deliveryPreference" label="How would you prefer customers to receive their orders?" layout="segmented" options={DELIVERY}
                  value={form.deliveryPreference} onChange={v => set("deliveryPreference", v)} error={errors.deliveryPreference} />
              </Section>

              <Section title="Regarding Cook Next Door">
                <Choice id="soldOnlineBefore" label="Have you previously sold homemade food through any online platform?" layout="segmented" options={YES_NO}
                  value={form.soldOnlineBefore} onChange={v => { set("soldOnlineBefore", v as YesNo); if (v !== "yes") { set("previousPlatform", ""); setErrors(e => ({ ...e, previousPlatform: undefined })); } }} error={errors.soldOnlineBefore} />
                {form.soldOnlineBefore === "yes" && (
                  <Field id="previousPlatform" label="Platform name" error={errors.previousPlatform}>
                    <input id="previousPlatform" maxLength={100} placeholder="Name of the app or website" value={form.previousPlatform}
                      onChange={e => set("previousPlatform", e.target.value)} className={inputCls(errors.previousPlatform)} {...aria("previousPlatform")} data-testid="input-previousPlatform" />
                  </Field>
                )}
                <Choice id="interest" label="Are you interested in joining Cook Next Door as a home chef?" layout="stack" options={INTEREST}
                  value={form.interest} onChange={v => set("interest", v)} error={errors.interest} />
                <Choice id="onboardingCall" label="Would you be available for a short onboarding discussion with our team?" layout="segmented" options={YES_NO}
                  value={form.onboardingCall} onChange={v => set("onboardingCall", v as YesNo)} error={errors.onboardingCall} />
              </Section>

              {/* Honeypot: hidden from people and screen readers; bots tend to fill it. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                <label htmlFor="website">Website</label>
                <input id="website" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={e => set("website", e.target.value)} />
              </div>

              <div className="border-t border-cnd-line pt-5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input id="consent" type="checkbox" checked={form.consent} onChange={e => set("consent", e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[#4A5427]" {...aria("consent")} data-testid="checkbox-consent" />
                  <span className="text-[14px] leading-snug text-cnd-ink">
                    I agree that Cook Next Door may contact me by phone, SMS or WhatsApp about chef onboarding.<span className="text-cnd-red" aria-hidden="true"> *</span>
                  </span>
                </label>
                {errors.consent && <p id="consent-error" className="mt-1 text-[13px] font-medium text-destructive">{errors.consent}</p>}
              </div>

              {failure && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive" data-testid="prereg-failure">{failure}</p>}

              <button type="submit" disabled={mutation.isPending}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-cnd-red text-[16px] font-bold text-white shadow-sm transition-colors hover:bg-cnd-red-deep disabled:opacity-70 disabled:cursor-not-allowed"
                data-testid="button-preregister">
                {mutation.isPending ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />Sending…</> : "Pre-register as a chef"}
              </button>
            </form>
          )}
        </section>
        <footer className="mt-6 text-center text-xs text-cnd-ink-soft">
          <LegalLinks />
          <p>© Cook Next Door</p>
        </footer>
      </main>
    </div>
  );
}
