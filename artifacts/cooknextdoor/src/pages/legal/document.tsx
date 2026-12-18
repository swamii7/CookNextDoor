import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { legalInfo } from "@/lib/legal-info";
import { isChefSignupHost } from "@/lib/chef-signup-host";

export function Detail({ field }: { field: keyof typeof legalInfo }) {
  const value = legalInfo[field];
  if (value.startsWith("[")) {
    return <mark className="inline-block max-w-full rounded border border-cnd-gold bg-amber-100 px-2 py-0.5 text-sm font-semibold text-cnd-ink [overflow-wrap:anywhere]">{value}</mark>;
  }
  return field === "contact" || field === "officerEmail" ? <a href={`mailto:${value}`}>{value}</a> : <>{value}</>;
}

// The registration-only host would otherwise show the registration form at these paths.
export function CustomerLink({ path, children }: { path: "/delete-account" | "/support"; children: ReactNode }) {
  return isChefSignupHost() ? <a href={`https://www.cooknextdoor.ai${path}`}>{children}</a> : <Link href={path}>{children}</Link>;
}

export function LegalDocument({ privacy = false, intro, children }: { privacy?: boolean; intro: ReactNode; children: ReactNode }) {
  const title = privacy ? "Privacy Policy" : "Terms of Service";
  const other = privacy ? "Terms of Service" : "Privacy Policy";
  const otherPath = privacy ? "/terms" : "/privacy";
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} – Cook Next Door`;
    window.scrollTo(0, 0);
    return () => { document.title = previous; };
  }, [title]);

  return (
    <div className="min-h-screen bg-cnd-cream text-cnd-ink">
      <header className="border-b border-cnd-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-10">
          <Link href="/" className="flex items-center gap-2 font-bold text-cnd-olive"><BrandLogo className="h-9 w-10" />Cook Next Door</Link>
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-cnd-olive hover:underline"><ArrowLeft size={16} />Back to home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-10 sm:py-16">
        <article>
          <h1 className="font-serif text-4xl font-semibold tracking-tight text-cnd-olive sm:text-5xl">{title}</h1>
          <p className="mt-3 text-sm font-semibold text-cnd-red-deep">Last updated: 15 December 2026</p>
          <p className="mt-6 text-lg leading-8">{intro}</p>
          <Link href={otherPath} className="mt-4 inline-flex items-center gap-2 font-semibold text-cnd-olive underline underline-offset-4">{other}<ArrowRight size={16} /></Link>
          <div className="mt-8 space-y-3 border-t border-cnd-line pt-1 leading-7 [overflow-wrap:anywhere] [&_h2]:pt-6 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-cnd-olive [&_a]:font-semibold [&_a]:text-cnd-red-deep [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_li]:marker:text-cnd-red">
            {children}
            <h2>Contact and complaints</h2>
            <p>For questions or help, visit <CustomerLink path="/support">Support</CustomerLink> or email <Detail field="contact" />.</p>
            <p>To raise a grievance, contact our grievance officer, <Detail field="officer" />, at <Detail field="officerEmail" />.</p>
          </div>
        </article>
        <footer className="mt-10 flex flex-wrap justify-between gap-4 border-t border-cnd-line pt-6 text-sm font-semibold text-cnd-olive underline underline-offset-4">
          <Link href="/">Back to home</Link><Link href={otherPath}>{other}</Link>
        </footer>
      </main>
    </div>
  );
}
