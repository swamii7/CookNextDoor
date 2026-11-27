import { Award, ExternalLink } from "lucide-react";

/** Official FSSAI online registration and licensing portal (FoSCoS). */
export const FSSAI_REGISTER_URL = "https://foscos.fssai.gov.in/";

/**
 * Shown on sign-in screens for chefs. Links to the official FSSAI portal so a
 * home cook who isn't registered yet can apply. It does not check or record
 * anyone's registration status.
 */
export function FssaiRegisterNotice({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex gap-3 rounded-xl border border-border bg-cnd-pistachio p-4 text-left ${className}`}
      data-testid="fssai-register-notice"
    >
      <Award className="mt-0.5 h-5 w-5 shrink-0 text-cnd-olive" aria-hidden />
      <div>
        <p className="text-[14px] font-semibold text-cnd-olive">Signing in as a chef?</p>
        <p className="mt-1 text-[13px] leading-5 text-foreground">
          Home food businesses in India need FSSAI registration. If you aren’t registered yet, you can apply on the
          official FSSAI portal.
        </p>
        <a
          href={FSSAI_REGISTER_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline"
          data-testid="link-fssai-register"
        >
          Register with FSSAI <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">(opens the official FSSAI website in a new tab)</span>
        </a>
      </div>
    </div>
  );
}
