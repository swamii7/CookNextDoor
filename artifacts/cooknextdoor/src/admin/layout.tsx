import { ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

/** Minimal shell for the operator-only admin page (separate admin sign-in). */
export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      <header className="sticky top-0 z-40 bg-background/90 backdrop-blur-md border-b border-border h-16 px-4 md:px-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5" data-testid="link-brand">
          <BrandLogo className="w-10 h-10" />
          <span className="font-serif text-[19px] font-bold text-cnd-olive tracking-tight">Cook Next Door</span>
        </Link>
        <Link href="/" data-testid="link-customer-site" className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" /> Back to site
        </Link>
      </header>
      <main className="px-4 md:px-8 py-8">
        <div className="max-w-3xl mx-auto">{children}</div>
      </main>
    </div>
  );
}

export function PageHeader({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      {eyebrow && <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-primary mb-2">{eyebrow}</p>}
      <h1 className="font-serif text-[34px] md:text-[44px] leading-[1.02] font-semibold text-cnd-olive tracking-tight" data-testid="text-page-title">{title}</h1>
      {sub && <p className="text-[15px] text-muted-foreground mt-2 max-w-2xl">{sub}</p>}
    </div>
  );
}
