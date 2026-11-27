import type { CommunityPost } from "@workspace/api-client-react";
import { Clock } from "lucide-react";

export function CommunityCountdown({ post, now }: { post: CommunityPost; now: number }) {
  const ready = post.readyAt ? Date.parse(post.readyAt) : null;
  const end = post.endsAt ? Date.parse(post.endsAt) : null;
  const finished = post.status !== "available" || (end != null && end <= now);
  const upcoming = !finished && ready != null && ready > now;
  const target = upcoming ? ready : end;
  const seconds = target == null ? 0 : Math.max(0, Math.ceil((target - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const duration = `${days ? `${days}d ` : ""}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <div className="my-3 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs">
      <p className="flex items-center gap-1.5 font-bold text-primary tabular-nums">
        <Clock aria-hidden="true" className="w-3.5 h-3.5" />
        {finished ? "Listing ended" : upcoming ? `Ready in ${duration}` : end ? `Pickup ends in ${duration}` : "No pickup deadline set"}
      </p>
      {target != null && !finished && (
        <p className="text-muted-foreground mt-1">
          {upcoming ? "Ready" : "Pickup ends"}: <time dateTime={new Date(target).toISOString()}>{new Date(target).toLocaleString()}</time>
        </p>
      )}
    </div>
  );
}
