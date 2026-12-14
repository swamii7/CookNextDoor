import { Link } from "wouter";
import { ChevronRight, LifeBuoy, Mail } from "lucide-react";
import { HELP_TOPICS } from "@/lib/order-tracker";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/support";

const mailto = (orderId: number, topic?: string) =>
  `${SUPPORT_MAILTO}?subject=${encodeURIComponent(`Order #${orderId}${topic ? ` - ${topic}` : ""}`)}`;

/**
 * "Help with this order". With `useCases` the topics open the in-app support form prefilled with the
 * order number and topic; otherwise they open an email to customer care with the order number in the subject.
 */
export function OrderHelp({ orderId, useCases }: { orderId: number; useCases: boolean }) {
  const row = "flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold hover:bg-secondary/60";
  return (
    <section id="order-help" aria-labelledby="order-help-title" className="bg-card border border-border rounded-2xl overflow-hidden" data-testid="section-order-help">
      <div className="p-5 pb-3">
        <h2 id="order-help-title" className="font-serif text-lg font-bold flex items-center gap-2"><LifeBuoy className="w-4 h-4" aria-hidden="true" /> Help with this order</h2>
        <p className="text-xs text-muted-foreground mt-1">Choose a topic. Order #{orderId} is added for you. Customer care will reply {useCases ? "in your support case" : "by email"}.</p>
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {HELP_TOPICS.map(t => (
          <li key={t}>
            {useCases
              ? <Link href={`/support?order=${orderId}&topic=${encodeURIComponent(t)}`} className={row} data-testid={`help-topic-${t}`}>
                  <span className="flex-1">{t}</span><ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              : <a href={mailto(orderId, t)} className={row} data-testid={`help-topic-${t}`}>
                  <span className="flex-1">{t}</span><ChevronRight className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
                </a>}
          </li>
        ))}
      </ul>
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
        Or email <a href={mailto(orderId)} className="font-semibold text-primary [overflow-wrap:anywhere]" data-testid="link-customer-care-order"><Mail className="inline w-3 h-3 mr-1" aria-hidden="true" />{SUPPORT_EMAIL}</a>
      </p>
    </section>
  );
}
