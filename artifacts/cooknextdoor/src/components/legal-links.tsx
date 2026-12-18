import { Link } from "wouter";

export function LegalLinks() {
  return (
    <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 text-sm font-semibold text-cnd-olive underline-offset-4">
      <Link href="/terms" className="py-3 hover:underline">Terms of Service</Link>
      <Link href="/privacy" className="py-3 hover:underline">Privacy Policy</Link>
    </nav>
  );
}
