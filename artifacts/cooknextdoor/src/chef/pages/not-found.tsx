import { Link } from "wouter";
import { ChefHat } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] w-full grid place-items-center bg-background px-6">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-full bg-secondary text-cnd-olive grid place-items-center mx-auto"><ChefHat className="w-8 h-8" /></div>
        <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-primary mt-6">404</p>
        <h1 className="font-serif text-4xl font-semibold text-cnd-olive mt-2">Not on this menu</h1>
        <p className="text-muted-foreground mt-3">That page isn't part of your kitchen workspace.</p>
        <Link href="/" className="inline-block mt-6 px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold" data-testid="link-home">Back to today</Link>
      </div>
    </div>
  );
}
