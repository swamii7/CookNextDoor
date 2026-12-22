import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMarketProfile, getGetMarketProfileQueryKey, useSaveMarketProfile,
  useListMarketAddresses, getListMarketAddressesQueryKey,
  useAddMarketAddress, useEditMarketAddress, useDeleteMarketAddress,
  MarketAddressInputLabel, type MarketAddress, type GeoResult,
} from "@workspace/api-client-react";
import { Briefcase, Home, Loader2, MapPin, Pencil, Plus, Trash2, Navigation, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AddressSearch } from "@/components/address-search";
import { KitchenMap } from "@/components/mini-map";
import { AUTH, errorText, scopedKey, useMarketUser } from "@/lib/market";
import { setCustomerLocation, useCustomerLocation } from "@/lib/location";
import { useToast } from "@/hooks/use-toast";

export function useMarketProfile() {
  const { ready, userId } = useMarketUser();
  const key = scopedKey(getGetMarketProfileQueryKey(), userId);
  return { ...useGetMarketProfile({ query: { queryKey: key, enabled: ready }, request: AUTH }), key };
}

export function useAddresses() {
  const { ready, userId } = useMarketUser();
  const key = scopedKey(getListMarketAddressesQueryKey(), userId);
  return { ...useListMarketAddresses({ query: { queryKey: key, enabled: ready }, request: AUTH }), key };
}

const card = "bg-card border border-border rounded-2xl p-5";

export function ProfileCard() {
  const profile = useMarketProfile();
  const save = useSaveMarketProfile({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");
  const { userId } = useMarketUser();
  const initFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (initFor.current !== userId) { setName(""); setPhone(""); setEmail(""); setErr(""); }
    if (profile.data && initFor.current !== userId) { initFor.current = userId; setName(profile.data.name); setPhone(profile.data.phone); setEmail(profile.data.email ?? ""); }
  }, [profile.data, userId]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, "");
    if (!name.trim()) return setErr("Add the name your cook should call out at pickup.");
    if (digits.length < 10) return setErr("Enter a 10-digit Indian mobile number.");
    setErr("");
    save.mutate({ data: { name: name.trim(), phone: phone.trim(), email: email.trim() } }, {
      onSuccess: (p) => { qc.setQueryData(profile.key, p); toast({ title: "Contact details saved" }); },
      onError: (e2) => setErr(errorText(e2)),
    });
  };

  return (
    <section className={card} aria-labelledby="h-contact">
      <h2 id="h-contact" className="font-serif text-xl font-bold text-cnd-olive">Contact details</h2>
      <p className="text-sm text-muted-foreground mb-4">Your name and mobile are shared only with the cook of an order you place. Your email isn't shared with cooks.</p>
      {profile.isLoading ? <div className="h-24 rounded-xl bg-muted animate-pulse" /> : profile.isError ? (
        <p className="text-sm text-destructive">Couldn't load your details. <button className="underline" onClick={() => void profile.refetch()}>Retry</button></p>
      ) : (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3">
          <label className="text-sm font-semibold">Name<Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="mt-1 bg-background" data-testid="input-profile-name" /></label>
          <label className="text-sm font-semibold">Mobile<Input value={phone} maxLength={30} inputMode="tel" placeholder="+91 98200 12345" onChange={(e) => setPhone(e.target.value)} className="mt-1 bg-background" data-testid="input-profile-phone" /></label>
          <label className="text-sm font-semibold sm:col-span-2">Email (optional)<Input type="email" value={email} maxLength={254} autoComplete="email" onChange={(e) => setEmail(e.target.value)} className="mt-1 bg-background" data-testid="input-profile-email" /></label>
          {err && <p role="alert" className="sm:col-span-2 text-sm text-destructive">{err}</p>}
          <button disabled={save.isPending} className="sm:col-span-2 justify-self-start px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-50 inline-flex items-center gap-2" data-testid="button-save-profile">
            {save.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Save details
          </button>
        </form>
      )}
    </section>
  );
}

const LABEL_ICON: Record<string, typeof Home> = { Home, Work: Briefcase, Other: MapPin };

export function AddressBook() {
  const list = useAddresses();
  const del = useDeleteMarketAddress({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const current = useCustomerLocation();
  const [editing, setEditing] = useState<MarketAddress | "new" | null>(null);

  const remove = (a: MarketAddress) => {
    if (!window.confirm(`Delete the ${a.label} address?`)) return;
    del.mutate({ id: a.id }, {
      onSuccess: () => { void qc.invalidateQueries({ queryKey: list.key }); toast({ title: "Address deleted" }); },
      onError: (e) => toast({ title: "Couldn't delete", description: errorText(e), variant: "destructive" }),
    });
  };

  return (
    <section className={card} aria-labelledby="h-addresses">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 id="h-addresses" className="font-serif text-xl font-bold text-cnd-olive">Saved places</h2>
          <p className="text-sm text-muted-foreground">Used to find kitchens within 15 km and to check pickup range.</p>
        </div>
        {!editing && <button onClick={() => setEditing("new")} className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-cnd-pistachio text-cnd-olive text-sm font-bold" data-testid="button-add-address"><Plus className="w-4 h-4" /> Add</button>}
      </div>
      {editing && <AddressForm initial={editing === "new" ? null : editing} onDone={() => setEditing(null)} listKey={list.key} />}
      {list.isLoading ? <div className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />)}</div>
        : list.isError ? <p className="text-sm text-destructive">Couldn't load saved places. <button className="underline" onClick={() => void list.refetch()}>Retry</button></p>
        : (list.data ?? []).length === 0 && !editing ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No saved places yet. Add Home or Work to browse faster.</div>
        ) : (
          <ul className="space-y-2 mt-2">
            {(list.data ?? []).map((a) => {
              const Icon = LABEL_ICON[a.label] ?? MapPin;
              const active = current && Math.abs(current.lat - a.lat) < 1e-5 && Math.abs(current.lng - a.lng) < 1e-5;
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3" data-testid={`row-address-${a.id}`}>
                  <span className="w-9 h-9 rounded-full bg-secondary grid place-items-center text-cnd-olive shrink-0"><Icon className="w-4 h-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{a.label}{active && <span className="ml-2 text-[10px] uppercase tracking-wider text-primary">Browsing here</span>}</p>
                    <p className="text-xs text-muted-foreground truncate">{a.address}</p>
                  </div>
                  {!active && <button onClick={() => { setCustomerLocation({ lat: a.lat, lng: a.lng, label: `${a.label}: ${a.address}` }); toast({ title: `Browsing near ${a.label}` }); }} className="p-2 text-cnd-olive" aria-label={`Browse near ${a.label}`} data-testid={`button-use-address-${a.id}`}><Navigation className="w-4 h-4" /></button>}
                  <button onClick={() => setEditing(a)} className="p-2 text-cnd-ink-soft" aria-label="Edit" data-testid={`button-edit-address-${a.id}`}><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => remove(a)} disabled={del.isPending} className="p-2 text-destructive" aria-label="Delete" data-testid={`button-delete-address-${a.id}`}><Trash2 className="w-4 h-4" /></button>
                </li>
              );
            })}
          </ul>
        )}
    </section>
  );
}

function AddressForm({ initial, onDone, listKey }: { initial: MarketAddress | null; onDone: () => void; listKey: readonly unknown[] }) {
  const [label, setLabel] = useState<MarketAddressInputLabel>((initial?.label as MarketAddressInputLabel) ?? "Home");
  const [text, setText] = useState(initial?.address ?? "");
  const [pin, setPin] = useState<GeoResult | null>(initial ? { label: initial.address, lat: initial.lat, lng: initial.lng } : null);
  const [confirmed, setConfirmed] = useState(!!initial);
  const [err, setErr] = useState("");
  const add = useAddMarketAddress({ request: AUTH });
  const edit = useEditMarketAddress({ request: AUTH });
  const qc = useQueryClient();
  const { toast } = useToast();
  const busy = add.isPending || edit.isPending;

  const submit = () => {
    if (!pin) return setErr("Search and pick your address so we can place the pin.");
    if (!confirmed) return setErr("Confirm the pin is on your building.");
    if (text.trim().length < 5) return setErr("Add flat, building and road.");
    const data = { label, address: text.trim(), lat: pin.lat, lng: pin.lng };
    const opts = {
      onSuccess: () => { void qc.invalidateQueries({ queryKey: listKey }); toast({ title: "Place saved" }); onDone(); },
      onError: (e: unknown) => setErr(errorText(e)),
    };
    if (initial) edit.mutate({ id: initial.id, data }, opts); else add.mutate({ data }, opts);
  };

  return (
    <div className="rounded-2xl bg-secondary/40 p-4 mb-4 space-y-3" data-testid="form-address">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Label">
          {Object.values(MarketAddressInputLabel).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={label === l} onClick={() => setLabel(l)} className={`px-3 py-1.5 rounded-full text-xs font-bold ${label === l ? "bg-cnd-olive text-cnd-cream" : "bg-card border border-border"}`} data-testid={`radio-label-${l}`}>{l}</button>
          ))}
        </div>
        <button onClick={onDone} aria-label="Cancel" className="p-1.5"><X className="w-4 h-4" /></button>
      </div>
      <AddressSearch value={text} onChange={setText} onPick={(r) => { setPin(r); setConfirmed(false); setErr(""); }} />
      {pin && (
        <>
          <KitchenMap lat={pin.lat} lng={pin.lng} label={pin.label} height={200} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 accent-[hsl(var(--primary))]" data-testid="checkbox-confirm-pin" />
            The pin is on my building. I understand cooks see only a pickup area until they accept.
          </label>
        </>
      )}
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
      <button onClick={submit} disabled={busy} className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm disabled:opacity-50 inline-flex items-center gap-2" data-testid="button-save-address">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} {initial ? "Update place" : "Save place"}
      </button>
    </div>
  );
}
