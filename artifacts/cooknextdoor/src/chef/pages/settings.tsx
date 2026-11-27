import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useUser } from "@/lib/auth";
import {
  useGetChefProfile,
  getGetChefProfileQueryKey,
  useUpdateChefProfile,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, MapPin, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChefGate } from "@/chef/components/chef-gate";
import { KitchenScheduleCard } from "@/chef/components/kitchen-schedule";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState } from "@/chef/components/states";
import { useToast } from "@/hooks/use-toast";
import { useChefSession } from "@/chef/hooks/use-chef-session";
import { normalizePhoneE164, PHONE_ERROR_MESSAGE } from "@/chef/lib/phone";

export default function SettingsPage() {
  return <ChefGate active="settings">{(id) => <Inner chefId={id} />}</ChefGate>;
}

function Inner({ chefId }: { chefId: number }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useUser();
  const session = useChefSession();
  const { data: profile, isLoading, isError, refetch } = useGetChefProfile(chefId, {
    query: { queryKey: getGetChefProfileQueryKey(chefId) },
    request: { credentials: "include" },
  });
  const update = useUpdateChefProfile({ request: { credentials: "include" } });

  const [pickupArea, setPickupArea] = useState("");
  const [kitchenName, setKitchenName] = useState("");
  const [chefName, setChefName] = useState("");
  const [tagline, setTagline] = useState("");
  const [bio, setBio] = useState("");
  const [instructions, setInstructions] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const initFor = useRef<number | null>(null);

  useEffect(() => {
    if (profile && initFor.current !== chefId) {
      initFor.current = chefId;
      setPickupArea(profile.pickupArea ?? "");
      setKitchenName(profile.kitchenName ?? "");
      setChefName(profile.name ?? "");
      setTagline(profile.tagline ?? "");
      setBio(profile.bio ?? "");
      setInstructions(profile.pickupInstructions ?? "");
      setPhone(profile.phone ?? "");
    }
  }, [profile, chefId]);

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError || !profile) return <ErrorState onRetry={() => refetch()} />;

  const hasLocation = profile.lat != null && profile.lng != null && profile.address.trim().length >= 3;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasLocation) return;
    const normalized = normalizePhoneE164(phone);
    if (normalized === null) {
      setPhoneError(PHONE_ERROR_MESSAGE);
      return;
    }
    setPhoneError(null);
    update.mutate(
      {
        id: chefId,
        data: {
          kitchenName: kitchenName.trim(),
          ...(chefName.trim() ? { name: chefName.trim() } : {}),
          tagline: tagline.trim(),
          bio: bio.trim(),
          address: profile.address,
          lat: profile.lat!,
          lng: profile.lng!,
          pickupArea: pickupArea.trim() || undefined,
          pickupInstructions: instructions.trim() || undefined,
          phone: normalized,
        },
      },
      {
        onSuccess: (saved) => {
          setPhone(normalized);
          queryClient.setQueryData(getGetChefProfileQueryKey(chefId), saved);
          void queryClient.invalidateQueries({ predicate: query => {
            const path = String(query.queryKey[0] ?? "");
            return path.startsWith("/api/chefs") || path.startsWith("/api/dishes");
          } });
          toast({ title: "Settings saved" });
        },
        onError: () => toast({ title: "Couldn't save settings", description: "Please try again.", variant: "destructive" }),
      },
    );
  };

  return (
    <>
      <PageHeader eyebrow="Kitchen" title="Settings" sub="Pickup details neighbours (and future delivery riders) rely on." />

      <div className="mb-6"><KitchenScheduleCard chefId={chefId} /></div>
      <div className="grid lg:grid-cols-[1.5fr_1fr] gap-6 items-start">
        <form onSubmit={save} className="bg-card border border-border rounded-2xl p-6 space-y-6">
          <div>
            <label htmlFor="settings-kitchen-name" className="text-sm font-bold block mb-1.5">Kitchen name</label>
            <Input id="settings-kitchen-name" value={kitchenName} onChange={(e) => setKitchenName(e.target.value)} maxLength={100} placeholder="e.g. Asha’s Home Kitchen" data-testid="input-settings-kitchen-name" />
            <p className="text-xs text-muted-foreground mt-1.5">Customers see this alongside your chef name in the cart and checkout.</p>
          </div>
          <div>
            <label htmlFor="settings-chef-name" className="text-sm font-bold block mb-1.5">Your name</label>
            <Input id="settings-chef-name" value={chefName} onChange={(e) => setChefName(e.target.value)} maxLength={80} className="bg-background" data-testid="input-settings-chef-name" />
          </div>
          <div>
            <label htmlFor="settings-tagline" className="text-sm font-bold block mb-1.5">Tagline</label>
            <Input id="settings-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={120} placeholder="e.g. Malvani fish thalis from my Dadar kitchen" className="bg-background" data-testid="input-settings-tagline" />
          </div>
          <div>
            <label htmlFor="settings-bio" className="text-sm font-bold block mb-1.5">About your kitchen</label>
            <Textarea id="settings-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={4} maxLength={1000} placeholder="Who cooks, what you make, what neighbours should know." className="bg-background" data-testid="input-settings-bio" />
            <p className="text-xs text-muted-foreground mt-1.5">Shown on your public kitchen page.</p>
          </div>
          {!hasLocation && (
            <Link href="/map" className="flex items-center gap-3 p-4 rounded-xl bg-primary/10 text-sm font-semibold text-primary" data-testid="link-set-location">
              <MapPin className="w-4 h-4" /> Set your kitchen location first, then you can save these details.
              <ArrowRight className="w-4 h-4 ml-auto" />
            </Link>
          )}
          <div>
            <label className="text-sm font-bold block mb-1.5">Neighbourhood name</label>
            <Input value={pickupArea} onChange={(e) => setPickupArea(e.target.value)} placeholder="e.g. Shivaji Park, Dadar" className="bg-background" data-testid="input-pickup-area" />
            <p className="text-xs text-muted-foreground mt-1.5">Shown to customers before their order is accepted.</p>
          </div>
          <div>
            <label className="text-sm font-bold block mb-1.5">Pickup instructions</label>
            <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={4} placeholder="e.g. Wing B, 3rd floor. Tell the watchman you are collecting a tiffin." className="bg-background" data-testid="input-pickup-instructions" />
          </div>
          <div>
            <label className="text-sm font-bold block mb-1.5">Contact mobile (+91)</label>
            <Input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setPhoneError(null); }} placeholder="98200 12345" className="bg-background max-w-xs" data-testid="input-phone" />
            {phoneError && <p className="text-xs text-destructive font-medium mt-1.5" data-testid="text-phone-error">{phoneError}</p>}
            <p className="text-xs text-muted-foreground mt-1.5">Couriers call this at pickup. Never shown to customers.</p>
          </div>
          <button type="submit" disabled={!hasLocation || update.isPending} className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-2 hover:bg-cnd-red-deep disabled:opacity-40" data-testid="button-save-settings">
            {update.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Save settings
          </button>
        </form>

        <aside className="space-y-5">
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="font-serif text-lg font-semibold text-cnd-olive mb-3">Kitchen</h2>
            <dl className="text-sm space-y-3">
              <div><dt className="text-xs text-muted-foreground font-semibold">Chef name</dt><dd className="font-medium" data-testid="text-chef-name">{session.chefName ?? "..."}</dd></div>
              <div><dt className="text-xs text-muted-foreground font-semibold">Address</dt><dd className="font-medium" data-testid="text-address">{profile.address || "Not set"}</dd></div>
            </dl>
            <Link href="/map" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary" data-testid="link-edit-location">Edit on map <ArrowRight className="w-4 h-4" /></Link>
          </section>
          <section className="bg-card border border-border rounded-2xl p-6">
            <h2 className="font-serif text-lg font-semibold text-cnd-olive mb-3">Account</h2>
            <dl className="text-sm space-y-3">
              <div><dt className="text-xs text-muted-foreground font-semibold">Signed in as</dt><dd className="font-medium">{user?.fullName || "Home chef"}</dd></div>
              <div><dt className="text-xs text-muted-foreground font-semibold">{user?.loginId ? "Login ID" : "Email"}</dt><dd className="font-medium">{user?.loginId ?? user?.primaryEmailAddress?.emailAddress ?? "-"}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground mt-4">Your account is shared with the Cook Next Door customer site.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
