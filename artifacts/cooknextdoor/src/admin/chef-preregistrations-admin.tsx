import { Fragment, useEffect, useState } from "react";
import { ChevronDown, Download, Loader2 } from "lucide-react";
import {
  getDownloadChefPreregistrationsCsvUrl,
  listChefPreregistrations,
  type ChefPreregistration,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";

const FOOD: Record<string, string> = { veg: "Veg", non_veg: "Non-Veg", both: "Both" };
const PRICE: Record<string, string> = { below_100: "Below ₹100", "100_150": "₹100–₹150", "150_200": "₹150–₹200", "200_300": "₹200–₹300", above_300: "Above ₹300" };
const ORDERS: Record<string, string> = { "1_5": "1–5", "6_10": "6–10", "11_20": "11–20", "20_plus": "More than 20" };
const HOURS: Record<string, string> = { morning: "Morning (7–11 AM)", afternoon: "Afternoon (11 AM–3 PM)", evening: "Evening (3–7 PM)", night: "Night (7–11 PM)" };
const FSSAI: Record<string, string> = { yes: "Yes", no: "No", applied: "Applied, awaiting" };
const DELIVERY: Record<string, string> = { pickup: "Customer pickup", self_delivery: "Self-delivery", both: "Both" };
const INTEREST: Record<string, string> = { yes: "Yes, definitely", interested: "Interested, would like to know more", maybe: "Maybe, need more details" };
const yn = (v: boolean) => (v ? "Yes" : "No");
const lbl = (m: Record<string, string>, v: string) => m[v] ?? v;
const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short", hour12: false });

/** Chef pre-launch interest list: newest first, searchable, CSV export (admin session cookie). */
export function ChefPreregistrationsAdmin() {
  const [rows, setRows] = useState<ChefPreregistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setOpen(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    listChefPreregistrations({ credentials: "include", cache: "no-store" })
      .then(data => { if (active) setRows(data); })
      .catch(() => { if (active) setError("Could not load pre-registrations. Check your admin session and retry."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reload]);

  const q = search.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, "");
  const shown = q
    ? rows.filter(r => r.fullName.toLowerCase().includes(q) || (qDigits && (r.mobile.includes(qDigits) || r.pincode.includes(qDigits))))
    : rows;

  const download = async () => {
    setDownloading(true); setDownloadError("");
    try {
      const res = await fetch(getDownloadChefPreregistrationsCsvUrl(), { credentials: "include", cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `chef-preregistrations-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setDownloadError("Download failed. Check your admin session and retry.");
    } finally { setDownloading(false); }
  };

  return (
    <section aria-label="Chef pre-registrations" className="bg-card border border-border rounded-2xl p-5 mb-6" data-testid="section-chef-preregistrations">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="text-xl font-serif font-bold">Chef pre-registrations</h2>
          {!loading && !error && (
            <p className="text-sm text-muted-foreground" data-testid="text-prereg-count">
              {rows.length} total{q ? ` · ${shown.length} matching` : ""}
            </p>
          )}
        </div>
        <button type="button" onClick={download} disabled={downloading || loading || !!error}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          data-testid="button-download-prereg-csv">
          {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Download CSV
        </button>
      </div>
      {downloadError && <p role="alert" className="text-sm text-destructive mb-2">{downloadError}</p>}
      <Input aria-label="Search pre-registrations" placeholder="Search name, mobile or PIN" value={search} onChange={e => setSearch(e.target.value)} className="mb-3" data-testid="input-prereg-search" />
      {loading ? <p>Loading pre-registrations…</p>
        : error ? <p role="alert">{error} <button className="underline" onClick={() => setReload(n => n + 1)}>Retry</button></p>
        : rows.length === 0 ? <p className="text-sm text-muted-foreground">No pre-registrations yet.</p>
        : shown.length === 0 ? <p className="text-sm text-muted-foreground">No pre-registrations match "{search.trim()}".</p>
        : (
          <div className="max-h-[600px] overflow-auto rounded-xl border border-border">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="sticky top-0 z-10 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-2"><span className="sr-only">Details</span></th>
                  {["Name", "Mobile", "Age", "Locality / PIN", "Specialities", "Price / meal", "Orders / day", "Interest", "Onboarding call", "Registered (IST)"].map(h => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {shown.map(r => {
                  const isOpen = open.has(r.id);
                  return (
                    <Fragment key={r.id}>
                      <tr className="border-t border-border align-top" data-testid={`row-prereg-${r.id}`}>
                        <td className="px-2 py-2">
                          <button type="button" onClick={() => toggle(r.id)} aria-expanded={isOpen} aria-controls={`prereg-detail-${r.id}`}
                            aria-label={`${isOpen ? "Hide" : "Show"} all details for ${r.fullName}`} className="grid h-7 w-7 place-items-center rounded-md hover:bg-muted" data-testid={`button-prereg-expand-${r.id}`}>
                            <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                          </button>
                        </td>
                        <td className="px-3 py-2 font-semibold">{r.fullName}</td>
                        <td className="px-3 py-2 whitespace-nowrap"><a className="underline-offset-2 hover:underline" href={`tel:+91${r.mobile}`}>+91 {r.mobile}</a></td>
                        <td className="px-3 py-2 tabular-nums">{r.age}</td>
                        <td className="px-3 py-2 max-w-[180px]">{r.locality}<span className="block text-xs text-muted-foreground">{r.pincode} · {r.city}</span></td>
                        <td className="px-3 py-2 max-w-[200px]">{r.cuisines}<span className="block text-xs text-muted-foreground">{lbl(FOOD, r.foodType)}</span></td>
                        <td className="px-3 py-2 whitespace-nowrap">{lbl(PRICE, r.priceRange)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{lbl(ORDERS, r.dailyOrders)}</td>
                        <td className="px-3 py-2 max-w-[160px]">{lbl(INTEREST, r.interest)}</td>
                        <td className="px-3 py-2">{yn(r.onboardingCall)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{IST.format(new Date(r.createdAt))}</td>
                      </tr>
                      {isOpen && (
                        <tr id={`prereg-detail-${r.id}`} className="bg-muted/40" data-testid={`detail-prereg-${r.id}`}>
                          <td />
                          <td colSpan={10} className="px-3 pb-4 pt-1">
                            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                              {([
                                ["Email", r.email || "—"],
                                ["Currently prepares food for selling", yn(r.sellsHomemadeFood)],
                                ["Food items to sell", r.menuItems],
                                ["Preferred working hours", r.workingHours.map(h => lbl(HOURS, h)).join(", ")],
                                ["FSSAI registration/licence", lbl(FSSAI, r.fssaiStatus)],
                                ["FSSAI number", r.fssaiNumber ? <>{r.fssaiNumber} <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">self-declared, not verified</span></> : "—"],
                                ["How customers receive orders", lbl(DELIVERY, r.deliveryPreference)],
                                ["Previously sold online", r.soldOnlineBefore ? `Yes${r.previousPlatform ? ` — ${r.previousPlatform}` : ""}` : "No"],
                                ["Source", r.sourceHost || "—"],
                              ] as [string, React.ReactNode][]).map(([k, v]) => (
                                <div key={k} className="min-w-0">
                                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{k}</dt>
                                  <dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{v}</dd>
                                </div>
                              ))}
                            </dl>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
    </section>
  );
}
