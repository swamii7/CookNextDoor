import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { listFssaiLicenses, updateFssaiLicense, type FssaiLicense } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";

export function FssaiAdmin() {
  const [records, setRecords] = useState<FssaiLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const queryClient = useQueryClient();
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    listFssaiLicenses({ credentials: "include", cache: "no-store" })
      .then(data => { if (active) setRecords(data); })
      .catch(() => { if (active) setError("Could not load licence records. Check your admin session and retry."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);
  return (
    <section aria-label="FSSAI licence management" className="bg-card border border-border rounded-2xl p-5 mb-6">
      <h2 className="text-xl font-serif font-bold mb-2">FSSAI licence review</h2>
      <p className="text-sm text-muted-foreground mb-3">Independently check the licence number, kitchen identity and expiry before marking it verified. A food-safety certificate, basic registration or general verified badge is not a licence. Uncheck verification to revoke eligibility. Expired records are automatically excluded from the customer filter.</p>
      <Input aria-label="Find a kitchen to review" placeholder="Find a chef or kitchen" value={search} onChange={e => setSearch(e.target.value)} className="mb-3" />
      {loading ? <p>Loading licence records…</p> : error ? <p role="alert">{error} <button className="underline" onClick={() => setReload(n => n + 1)}>Retry</button></p> :
        <div className="space-y-3 max-h-[600px] overflow-y-auto">
          {records.filter(row => `${row.name} ${row.kitchenName}`.toLowerCase().includes(search.toLowerCase())).map(record =>
            <LicenseEditor key={record.id} record={record} onSaved={saved => {
              setRecords(rows => rows.map(row => row.id === saved.id ? saved : row));
              void queryClient.invalidateQueries({ predicate: query =>
                String(query.queryKey[0]).startsWith("/api/dishes") || String(query.queryKey[0]).startsWith("/api/chefs") || query.queryKey[0] === "cart-live-availability",
              });
            }} />
          )}
          {!records.length && <p>No kitchens to review yet.</p>}
        </div>}
    </section>
  );
}
function LicenseEditor({ record, onSaved }: { record: FssaiLicense; onSaved: (saved: FssaiLicense) => void }) {
  const [number, setNumber] = useState(record.fssaiLicenseNumber);
  const [until, setUntil] = useState(record.fssaiValidUntil);
  const [verified, setVerified] = useState(record.fssaiVerified);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  return (
    <form className="rounded-xl border border-border p-3" onSubmit={async event => {
      event.preventDefault();
      if (saving) return;
      setSaving(true); setMessage(""); setFailed(false);
      try {
        const saved = await updateFssaiLicense(record.id, { fssaiLicenseNumber: number.trim(), fssaiValidUntil: until, fssaiVerified: verified }, { credentials: "include" });
        onSaved(saved);
        setMessage("Licence record saved.");
      } catch {
        setFailed(true);
        setMessage("Could not save. Verification needs a 14-digit licence number and a valid unexpired date. Check your admin session if the details are correct.");
      } finally { setSaving(false); }
    }}>
      <h3 className="font-semibold">{record.name}{record.kitchenName ? ` · ${record.kitchenName}` : ""}</h3>
      <p className="text-xs text-muted-foreground mb-2">{record.eligible ? "Eligible for FSSAI-Licensed Only" : "Not eligible for FSSAI-Licensed Only"}</p>
      <fieldset disabled={saving} className="space-y-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">FSSAI licence number
            <Input inputMode="numeric" pattern="[0-9]{14}" maxLength={14} required={verified} value={number} onChange={e => setNumber(e.target.value)} />
          </label>
          <label className="text-sm">Valid until (India date)
            <Input type="date" required={verified} value={until} onChange={e => setUntil(e.target.value)} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={verified} onChange={e => setVerified(e.target.checked)} />I have independently verified this licence</label>
        <button className="bg-primary text-primary-foreground rounded-lg px-3 py-2 text-sm font-semibold">{saving ? "Saving…" : "Save licence record"}</button>
      </fieldset>
      {message && <p role={failed ? "alert" : "status"} className={`text-sm mt-2 ${failed ? "text-destructive" : "text-primary"}`}>{message}</p>}
    </form>
  );
}
