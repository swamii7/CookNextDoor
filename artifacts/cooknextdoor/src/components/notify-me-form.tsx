import { useState } from "react";
import { joinWaitlist } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Loader2, Check } from "lucide-react";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Returns a normalized contact (email lowercased or +91XXXXXXXXXX), or null if invalid. */
export function normalizeContact(raw: string): string | null {
  const v = raw.trim();
  if (v.includes("@")) return EMAIL_RE.test(v) ? v.toLowerCase() : null;
  const digits = v.replace(/[\s\-().]/g, "");
  const m = digits.match(/^(?:\+91|0091|91|0)?([6-9]\d{9})$/);
  return m ? `+91${m[1]}` : null;
}

function errorMessage(err: unknown): string {
  const data = (err as { data?: { error?: unknown } } | null)?.data;
  if (data && typeof data.error === "string" && data.error) return data.error;
  return "We couldn't save your details. Please try again.";
}

export function NotifyMeForm({
  area, lat, lng, idPrefix, successText, buttonLabel = "Notify me",
}: { area: string; lat?: number; lng?: number; idPrefix: string; successText: string; buttonLabel?: string }) {
  const [contact, setContact] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const submit = async () => {
    if (status === "saving") return;
    const normalized = normalizeContact(contact);
    if (!normalized) {
      setStatus("error");
      setError("Enter a valid email or a 10-digit Indian mobile number (starting 6–9).");
      return;
    }
    setStatus("saving");
    setError("");
    try {
      const res = await joinWaitlist({ contact: normalized, area, lat, lng });
      if (res?.success === true) setStatus("done");
      else { setStatus("error"); setError("We couldn't confirm your registration. Please try again."); }
    } catch (err) {
      setStatus("error");
      setError(errorMessage(err));
    }
  };

  if (status === "done") {
    return (
      <div role="status" aria-live="polite" className="rounded-xl border border-cnd-sage/40 bg-secondary/60 p-4 text-left" data-testid={`status-${idPrefix}-success`}>
        <p className="text-sm font-bold text-cnd-olive flex items-center gap-2"><Check className="w-4 h-4" aria-hidden="true" /> You're registered.</p>
        <p className="text-xs text-muted-foreground mt-1">{successText}</p>
      </div>
    );
  }

  const inputId = `${idPrefix}-contact`;
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <label htmlFor={inputId} className="sr-only">Email or Indian mobile number</label>
      <div className="flex gap-2">
        <Input id={inputId} type="text" inputMode="email" autoComplete="email" placeholder="Email or +91 mobile number"
          value={contact} disabled={status === "saving"}
          aria-invalid={status === "error" || undefined} aria-describedby={status === "error" ? `${inputId}-error` : undefined}
          onChange={(e) => { setContact(e.target.value); if (status === "error") { setStatus("idle"); setError(""); } }}
          data-testid={`input-${idPrefix}-contact`} />
        <button type="submit" disabled={status === "saving" || contact.trim().length < 3}
          className="shrink-0 bg-primary text-primary-foreground font-bold text-sm px-4 rounded-xl disabled:opacity-50 min-w-[96px] grid place-items-center"
          data-testid={`button-${idPrefix}-notify`}>
          {status === "saving" ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Saving</span></> : buttonLabel}
        </button>
      </div>
      {status === "saving" && <p role="status" className="sr-only">Saving your details…</p>}
      {status === "error" && <p id={`${inputId}-error`} role="alert" className="text-xs text-destructive mt-2 text-left">{error}</p>}
    </form>
  );
}
