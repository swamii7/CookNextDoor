import { MapPin } from "lucide-react";
import { NEARBY_RADIUS_KM } from "@/lib/location";
import { NearbyChefAlert } from "@/components/nearby-chef-alert";
import { NotifyMeForm } from "@/components/notify-me-form";

export function WaitlistCard({ areaLabel, lat, lng }: { areaLabel: string; lat?: number; lng?: number }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-5 md:p-8 mb-6 text-center max-w-xl mx-auto">
      <div className="w-12 h-12 bg-primary/10 text-primary rounded-full grid place-items-center mx-auto mb-3"><MapPin className="w-6 h-6" /></div>
      <h3 className="font-serif font-bold text-lg mb-1 text-cnd-olive">No nearby chefs found</h3>
      <p className="text-sm text-muted-foreground mb-4">We couldn’t find chefs with listed locations within {NEARBY_RADIUS_KM} km. Request an alert when a nearby kitchen has food available.</p>
      <NearbyChefAlert />
      <details className="mt-4 text-left">
        <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">Or join the email / mobile contact waitlist</summary>
        <p className="text-xs text-muted-foreground my-3">Save your details for future area updates. Email and SMS alerts are not sent automatically.</p>
        <NotifyMeForm area={areaLabel} lat={lat} lng={lng} idPrefix="waitlist" buttonLabel="Join waitlist" successText="Your contact details are saved for future area updates." />
      </details>
    </div>
  );
}
