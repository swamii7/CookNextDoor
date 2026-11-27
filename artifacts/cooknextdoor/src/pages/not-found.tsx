import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { UtensilsCrossed } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-background">
      <Card className="w-full max-w-md mx-4 border-cnd-line bg-cnd-surface">
        <CardContent className="pt-6">
          <div className="flex items-center mb-4 gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cnd-pistachio">
              <UtensilsCrossed className="h-5 w-5 text-cnd-olive" />
            </span>
            <h1 className="font-serif text-2xl font-bold text-cnd-olive">This table isn't set</h1>
          </div>
          <p className="mt-2 text-sm text-cnd-ink-soft">
            We couldn't find that page. It may have moved, or the link is out of date.
          </p>
          <Link href="/" className="mt-6 inline-flex rounded-full bg-cnd-red px-5 py-2.5 text-sm font-semibold text-cnd-surface hover:bg-cnd-red-deep" data-testid="link-home">
            Back to the neighbourhood
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
