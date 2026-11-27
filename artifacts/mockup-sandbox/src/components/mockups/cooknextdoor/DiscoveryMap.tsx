import { Search, List, Map as MapIcon, ChevronDown } from "lucide-react";
import { AppScreen, BottomNav, CND, IMG, VerifiedBadge, StarRating, Chip } from "./_shared/kit";

function Pin({
  x,
  y,
  price,
  active = false,
}: {
  x: string;
  y: string;
  price: string;
  active?: boolean;
}) {
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
      style={{ left: x, top: y }}
    >
      <div
        className="px-2.5 py-1 rounded-full text-[12px] font-bold shadow-md whitespace-nowrap"
        style={{
          backgroundColor: active ? CND.red : CND.surface,
          color: active ? "#FFFFFF" : CND.ink,
          border: `1.5px solid ${active ? CND.red : CND.line}`,
        }}
      >
        {price}
      </div>
      <div
        className="w-2.5 h-2.5 rotate-45 -mt-1"
        style={{ backgroundColor: active ? CND.red : CND.surface, border: `1.5px solid ${active ? CND.red : CND.line}` }}
      />
    </div>
  );
}

export function DiscoveryMap() {
  return (
    <AppScreen nav={<BottomNav active="home" />}>
      {/* Header */}
      <div className="px-5 pt-2 pb-3">
        <div className="flex justify-between items-center mb-4">
          <button className="flex items-center gap-1 font-semibold text-lg" style={{ color: CND.ink }}>
            Maple Grove · 2 mi <ChevronDown className="w-5 h-5" />
          </button>
          <div className="flex bg-white rounded-xl border p-1" style={{ borderColor: CND.line }}>
            <button className="px-3 py-2 rounded-lg" style={{ color: CND.inkSoft }}>
              <List className="w-4 h-4" />
            </button>
            <button className="px-3 py-2 rounded-lg shadow-sm" style={{ backgroundColor: CND.cream, color: CND.ink }}>
              <MapIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: CND.inkSoft }} />
          <input
            type="text"
            placeholder="Search dishes or chefs"
            className="w-full pl-10 pr-4 py-3 rounded-xl border bg-white focus:outline-none"
            style={{ borderColor: CND.line }}
          />
        </div>
      </div>

      {/* Map area */}
      <div className="relative flex-1 min-h-[430px] mx-5 rounded-2xl overflow-hidden border" style={{ borderColor: CND.line }}>
        <img src={IMG.map} alt="Neighborhood map" className="absolute inset-0 w-full h-full object-cover" />

        {/* Radius ring centered on user */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ width: 220, height: 220, backgroundColor: "rgba(47,90,120,0.10)", border: `2px solid ${CND.blue}` }}
        />
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow"
          style={{ backgroundColor: CND.blue }}
        />
        <span
          className="absolute left-1/2 top-1/2 translate-x-3 translate-y-2 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/90"
          style={{ color: CND.blue }}
        >
          You
        </span>

        {/* Chef pins within radius */}
        <Pin x="38%" y="36%" price="$9.50" active />
        <Pin x="63%" y="42%" price="$7.00" />
        <Pin x="47%" y="63%" price="$8.00" />
        <Pin x="70%" y="66%" price="$6.50" />

        {/* Radius selector overlay */}
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Chip tone="red" style={{ boxShadow: "0 2px 6px rgba(0,0,0,0.12)" }}>2 mi</Chip>
          <Chip tone="neutral" style={{ backgroundColor: "rgba(255,255,255,0.92)" }}>5 mi</Chip>
          <Chip tone="neutral" style={{ backgroundColor: "rgba(255,255,255,0.92)" }}>10 mi</Chip>
        </div>
      </div>

      {/* Selected chef bottom card */}
      <div className="px-5 pt-3 pb-4">
        <div className="bg-white rounded-2xl p-3 shadow-sm border flex items-center gap-3" style={{ borderColor: CND.line }}>
          <img src={IMG.butterChicken} alt="Butter Chicken" className="w-16 h-16 rounded-xl object-cover" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold truncate" style={{ color: CND.ink }}>Butter Chicken</h3>
              <span className="font-bold shrink-0" style={{ color: CND.ink }}>$9.50</span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <img src={IMG.chefRaj} alt="Raj Patel" className="w-4 h-4 rounded-full object-cover" />
              <span className="text-[13px]" style={{ color: CND.inkSoft }}>Raj Patel</span>
              <VerifiedBadge />
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <StarRating value={4.9} count={128} size={13} />
              <span className="text-[12px] font-medium" style={{ color: CND.blue }}>0.4 mi away</span>
            </div>
          </div>
        </div>
      </div>
    </AppScreen>
  );
}
