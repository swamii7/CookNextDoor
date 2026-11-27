import React from "react";
import { AppScreen, CND, PrimaryButton, GhostButton } from "./_shared/kit";
import { SearchX, WifiOff } from "lucide-react";

export function ErrorState() {
  return (
    <AppScreen bg={CND.cream}>
      <div className="px-4 py-12 space-y-8">
        
        {/* EMPTY STATE */}
        <section>
          <div className="text-xs font-semibold tracking-wider uppercase mb-3 px-2" style={{ color: CND.inkSoft }}>
            Empty state
          </div>
          <div className="rounded-2xl p-8 text-center flex flex-col items-center border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: CND.creamDeep }}>
              <SearchX size={32} style={{ color: CND.inkSoft }} />
            </div>
            <h2 className="text-xl font-bold mb-2 cnd-display" style={{ color: CND.ink }}>
              No meals nearby right now
            </h2>
            <p className="mb-6 text-sm" style={{ color: CND.inkSoft }}>
              Try widening your radius or check back around dinnertime.
            </p>
            <PrimaryButton className="px-6 rounded-full">
              Widen search radius
            </PrimaryButton>
          </div>
        </section>

        {/* ERROR STATE */}
        <section>
          <div className="text-xs font-semibold tracking-wider uppercase mb-3 px-2" style={{ color: CND.inkSoft }}>
            Error state
          </div>
          <div className="rounded-2xl p-8 text-center flex flex-col items-center border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: '#FDECEA' }}>
              <WifiOff size={32} style={{ color: CND.red }} />
            </div>
            <h2 className="text-xl font-bold mb-2 cnd-display" style={{ color: CND.ink }}>
              Something's not cooking
            </h2>
            <p className="mb-6 text-sm" style={{ color: CND.inkSoft }}>
              We lost the connection. Check your network and try again.
            </p>
            <PrimaryButton className="w-full rounded-xl mb-3">
              Retry
            </PrimaryButton>
            <GhostButton className="w-full rounded-xl">
              Go home
            </GhostButton>
          </div>
        </section>

      </div>
    </AppScreen>
  );
}
