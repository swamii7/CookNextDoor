import { useState } from "react";
import { FssaiRegisterNotice } from "@/components/fssai-register-notice";
import { Link, useLocation } from "wouter";
import { useUser, useAuth } from "@/lib/auth";
import { searchLocations } from "@workspace/api-client-react";
import { PortalLayout, PageHeader } from "@/chef/components/layout";
import { API_BASE } from "@/chef/lib/api";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useChefSession } from "@/chef/hooks/use-chef-session";
import { normalizePhoneE164, PHONE_ERROR_MESSAGE } from "@/chef/lib/phone";
import {
  ChefHat,
  MapPin,
  Search,
  Loader2,
  ShieldCheck,
  Clock,
  CheckCircle2,
  Check,
} from "lucide-react";


interface GeoOption {
  label: string;
  lat: number;
  lng: number;
}

const STEPS = ["Profile", "Kitchen", "Review"];

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-between mb-8 relative px-2">
      <div className="absolute top-4 left-8 right-8 h-[2px] bg-border" />
      {STEPS.map((label, i) => (
        <div key={label} className="relative z-10 flex flex-col items-center gap-1">
          <div
            className={`w-8 h-8 rounded-full grid place-items-center text-sm font-semibold border ${
              i < current
                ? "bg-primary text-primary-foreground border-primary"
                : i === current
                  ? "bg-card text-primary border-primary border-2"
                  : "bg-card text-muted-foreground border-border"
            }`}
          >
            {i < current ? <Check className="w-4 h-4" /> : i + 1}
          </div>
          <span
            className={`text-[10px] font-medium ${
              i <= current ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <PortalLayout active="" showNav={false}>
      <div className="max-w-2xl mx-auto bg-card border border-border rounded-3xl overflow-hidden">{children}</div>
    </PortalLayout>
  );
}

function TopBar({ title }: { title: string; backTo?: string }) {
  return (
    <div className="px-6 pt-8">
      <PageHeader eyebrow="Become a Neighbourhood Chef" title={title} />
    </div>
  );
}

export default function BecomeAChefPage() {
  const session = useChefSession();
  const { user } = useUser();
  const { getToken } = useAuth();
  const [, setLocation] = useLocation();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(user?.fullName ?? "");
  const [kitchenName, setKitchenName] = useState("");
  const [contactEmail, setContactEmail] = useState(user?.primaryEmailAddress?.emailAddress ?? "");
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [yearsCooking, setYearsCooking] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [pickupArea, setPickupArea] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [foodHandlerCertified, setFoodHandlerCertified] = useState(false);
  const [results, setResults] = useState<GeoOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (session.state === "loading" || session.state === "error") {
    return (
      <Screen>
        <TopBar title="Become a chef" backTo="/account" />
        <div className="p-6 space-y-3"><div className="h-6 w-1/2 rounded bg-secondary animate-pulse" /><div className="h-24 rounded-xl bg-secondary animate-pulse" /></div>
      </Screen>
    );
  }

  if (session.state === "signed-out") {
    return (
      <Screen>
        <TopBar title="Become a chef" backTo="/account" />
        <div className="flex flex-col items-center text-center px-8 pt-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary grid place-items-center">
            <ChefHat className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold">Cook for your neighbours</h1>
          <p className="text-sm text-muted-foreground">
            Sign in or create an account first, then apply to open your home kitchen.
          </p>
          <Link
            href={`~/sign-in?redirect_url=${encodeURIComponent(window.location.href)}`}
            className="bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-xl"
            data-testid="link-sign-in"
          >
            Sign In
          </Link>
          <FssaiRegisterNotice className="mt-4 w-full" />
        </div>
      </Screen>
    );
  }

  if (session.state === "approved" || submitted) {
    return (
      <Screen>
        <TopBar title="Become a chef" backTo="/account" />
        <div className="flex flex-col items-center text-center px-8 pt-16 gap-4">
          <CheckCircle2 className="w-12 h-12 text-primary" />
          <h1 className="font-serif text-2xl font-bold">Your kitchen is ready!</h1>
          <p className="text-sm text-muted-foreground">Applications are automatically accepted for now. You can open your dashboard immediately. This does not verify your identity, kitchen or food-safety credentials.</p>
          <Link
            href="/"
            className="bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-xl"
            data-testid="link-kitchen"
          >
            Go to my kitchen
          </Link>
        </div>
      </Screen>
    );
  }

  if (session.state === "pending") {
    return (
      <Screen>
        <TopBar title="Become a chef" backTo="/account" />
        <div className="flex flex-col items-center text-center px-8 pt-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary grid place-items-center">
            <Clock className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold" data-testid="text-pending-title">
            Application received
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Refresh your session to activate your kitchen. Applications are automatically accepted for now.
          </p>
          <button onClick={session.refetch} className="text-primary font-semibold text-sm">Refresh kitchen access</button>
        </div>
      </Screen>
    );
  }

  if (session.state === "rejected") {
    return (
      <Screen>
        <TopBar title="Become a chef" backTo="/account" />
        <div className="flex flex-col items-center text-center px-8 pt-16 gap-4">
          <h1 className="font-serif text-2xl font-bold">Application declined</h1>
          <p className="text-sm text-muted-foreground">
            Unfortunately your previous application wasn't approved. Contact support if
            you think this is a mistake.
          </p>
        </div>
      </Screen>
    );
  }

  const runSearch = async () => {
    if (address.trim().length < 3) return;
    setSearching(true);
    setError(null);
    try {
      const found = await searchLocations({ q: address.trim() });
      setResults(found);
      if (found.length === 0) {
        setError("No matches found. Try adding city and state.");
      }
    } catch {
      setError("Address lookup is unavailable right now.");
    } finally {
      setSearching(false);
    }
  };

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()) && contactEmail.trim().length <= 254;
  const phoneValid = /^\+?[\d\s().-]+$/.test(phone.trim()) && !!normalizePhoneE164(phone);
  const profileValid = name.trim().length >= 2 && name.trim().length <= 80 && emailValid && phoneValid;
  const kitchenValid = lat !== null && lng !== null && address.trim().length >= 5;

  const continueFromKitchen = () => {
    if (!profileValid) { setStep(0); return; }
    if (!kitchenValid) return;
    if (normalizePhoneE164(phone) === null) {
      setPhoneError(PHONE_ERROR_MESSAGE);
      return;
    }
    setPhoneError(null);
    setStep(2);
  };

  const submit = async () => {
    if (!profileValid) { setStep(0); setError("Complete your name, contact email and phone number."); return; }
    if (!kitchenValid) { setStep(1); return; }
    const normalizedPhone = normalizePhoneE164(phone);
    if (normalizedPhone === null) {
      setError(PHONE_ERROR_MESSAGE);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/api/chef/apply`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: name.trim(),
          kitchenName: kitchenName.trim(),
          contactEmail: contactEmail.trim(),
          tagline: tagline.trim(),
          bio: bio.trim(),
          yearsCooking: yearsCooking ? parseInt(yearsCooking, 10) || 0 : 0,
          address: address.trim(),
          lat,
          lng,
          pickupArea: pickupArea.trim(),
          pickupInstructions: pickupInstructions.trim(),
          phone: normalizedPhone,
          foodHandlerCertified,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Something went wrong. Please try again.");
        return;
      }
      setSubmitted(true);
      session.refetch();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <TopBar title="Become a home chef" backTo="/account" />
      <div className="px-5 py-4 pb-16">
        <StepIndicator current={step} />

        {step === 0 && (
          <div>
            <h1 className="font-serif text-2xl font-bold mb-2">Tell us about you</h1>
            <p className="text-sm text-muted-foreground mb-6">
              This is what neighbours will see on your chef profile.
            </p>
            <div className="space-y-4">
              <div>
                <label htmlFor="chef-name" className="text-sm font-semibold block mb-1.5">Chef name *</label>
                <Input
                  id="chef-name" required maxLength={80} autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sunita Deshpande"
                  data-testid="input-chef-name"
                />
              </div>
              <div>
                <label htmlFor="kitchen-name" className="text-sm font-semibold block mb-1.5">Kitchen name (optional)</label>
                <Input id="kitchen-name" maxLength={100} value={kitchenName} onChange={(e) => setKitchenName(e.target.value)} placeholder="e.g. Asha’s Home Kitchen" data-testid="input-kitchen-name" />
                <p className="text-xs text-muted-foreground mt-1 mb-4">Shown alongside your chef name in customers’ carts and checkout.</p>
                <label htmlFor="contact-email" className="text-sm font-semibold block mb-1.5">Contact email *</label>
                <Input id="contact-email" type="email" required maxLength={254} autoComplete="email"
                  value={contactEmail} onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com" data-testid="input-contact-email"
                  aria-invalid={!!contactEmail && !emailValid} aria-describedby="email-help" />
                <p id="email-help" className="text-xs text-muted-foreground mt-1.5">
                  {contactEmail && !emailValid ? "Enter a valid email address." : "For contacting you about your kitchen. Not shown to customers."}
                </p>
              </div>
              <div>
                <label htmlFor="contact-phone" className="text-sm font-semibold block mb-1.5">Phone number *</label>
                <Input id="contact-phone" type="tel" required maxLength={30} autoComplete="tel"
                  value={phone} onChange={(e) => { setPhone(e.target.value); setPhoneError(null); }}
                  placeholder="e.g. 98200 12345" data-testid="input-phone"
                  aria-invalid={!!phone && !phoneValid} aria-describedby="phone-help" />
                <p id="phone-help" className="text-xs text-muted-foreground mt-1.5">
                  {phone && !phoneValid ? PHONE_ERROR_MESSAGE : "Required for pickup coordination. Not shown to customers."}
                </p>
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1.5">Tagline</label>
                <Input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Aai-style Maharashtrian thalis, made fresh daily"
                  data-testid="input-tagline"
                />
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1.5">Your story</label>
                <Textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What do you love to cook? Where did you learn?"
                  rows={4}
                  data-testid="input-bio"
                />
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1.5">Years cooking</label>
                <Input
                  type="number"
                  min={0}
                  value={yearsCooking}
                  onChange={(e) => setYearsCooking(e.target.value)}
                  placeholder="e.g. 8"
                  data-testid="input-years"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={!profileValid}
              onClick={() => { if (profileValid) setStep(1); }}
              className="w-full mt-8 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
              data-testid="button-next-profile"
            >
              Continue
            </button>
            {!profileValid && <p className="text-xs text-muted-foreground mt-2" role="status">Complete your chef name, a valid contact email and phone number to continue.</p>}
          </div>
        )}

        {step === 1 && (
          <div>
            <h1 className="font-serif text-2xl font-bold mb-2">Your kitchen</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Where will neighbours pick up their food?
            </p>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold block mb-1.5">Home address *</label>
                <div className="flex gap-2">
                  <Input
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      setLat(null);
                      setLng(null);
                    }}
                    placeholder="Flat, building, road, area, Mumbai PIN code"
                    data-testid="input-address"
                  />
                  <button
                    type="button"
                    onClick={runSearch}
                    disabled={searching}
                    className="shrink-0 w-11 rounded-xl bg-primary text-primary-foreground grid place-items-center disabled:opacity-40"
                    data-testid="button-search-address"
                  >
                    {searching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                  </button>
                </div>
                {results.length > 0 && (
                  <div className="mt-2 bg-card border border-border rounded-xl overflow-hidden">
                    {results.map((r, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setAddress(r.label);
                          setLat(r.lat);
                          setLng(r.lng);
                          setResults([]);
                          setError(null);
                        }}
                        className="w-full text-left px-4 py-3 text-sm hover:bg-muted flex items-start gap-2 border-b border-border last:border-b-0"
                        data-testid={`option-address-${i}`}
                      >
                        <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        {r.label}
                      </button>
                    ))}
                  </div>
                )}
                {lat !== null && (
                  <p className="text-xs text-primary font-semibold mt-1.5 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Address confirmed
                  </p>
                )}
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1.5">Neighbourhood name</label>
                <Input
                  value={pickupArea}
                  onChange={(e) => setPickupArea(e.target.value)}
                  placeholder="e.g. Shivaji Park, Dadar"
                  data-testid="input-pickup-area"
                />
              </div>
              <div>
                <label className="text-sm font-semibold block mb-1.5">Pickup instructions</label>
                <Textarea
                  value={pickupInstructions}
                  onChange={(e) => setPickupInstructions(e.target.value)}
                  placeholder="e.g. Wing B, 3rd floor. Collect from the society gate, 7 to 9 pm"
                  rows={3}
                  data-testid="input-pickup-instructions"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl flex gap-3 items-start mt-6 bg-primary/5">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-primary" />
              <p className="text-sm leading-relaxed">
                <strong className="block mb-1 text-primary">Safety first</strong>
                Your exact address is only shared with neighbours after they place an
                order. The map shows an approximate location.
              </p>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="flex-1 py-3.5 rounded-xl border border-border bg-card font-semibold"
                data-testid="button-back-kitchen"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!kitchenValid}
                onClick={continueFromKitchen}
                className="flex-1 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
                data-testid="button-next-kitchen"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="font-serif text-2xl font-bold mb-2">Review & submit</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Applications are automatically accepted for now. Acceptance does not verify your identity, kitchen or food-safety credentials, and is not a government licence.
            </p>

            <div className="bg-card border border-border rounded-2xl p-4 space-y-3 mb-5">
              <div>
                <p className="text-xs text-muted-foreground font-semibold">Chef name</p>
                <p className="font-medium">{name}</p>
              </div>
              {tagline && (
                <div>
                  <p className="text-xs text-muted-foreground font-semibold">Tagline</p>
                  <p className="font-medium">{tagline}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-muted-foreground font-semibold">Kitchen address</p>
                <p className="font-medium">{address}</p>
              </div>
              {pickupArea && (
                <div>
                  <p className="text-xs text-muted-foreground font-semibold">Neighbourhood</p>
                  <p className="font-medium">{pickupArea}</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between bg-card border border-border rounded-2xl p-4 mb-6">
              <div className="pr-4">
                <p className="font-semibold text-sm">FSSAI / food safety</p>
                <p className="text-xs text-muted-foreground">
                  I hold FSSAI registration or a food safety training certificate
                </p>
              </div>
              <Switch
                checked={foodHandlerCertified}
                onCheckedChange={setFoodHandlerCertified}
                data-testid="switch-food-handler"
              />
            </div>

            {error && (
              <p className="text-sm text-destructive font-medium mb-4" data-testid="text-error">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 py-3.5 rounded-xl border border-border bg-card font-semibold"
                data-testid="button-back-review"
              >
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={submit}
                className="flex-1 py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
                data-testid="button-submit-application"
              >
                {submitting ? "Creating kitchen..." : "Create my kitchen"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Screen>
  );
}
