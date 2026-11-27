import { Heart, Clock, Users } from "lucide-react";
import { AppScreen, BottomNav, CND, IMG, Chip, PrimaryButton, GhostButton, VerifiedBadge } from "./_shared/kit";

export function CommunityTable() {
  return (
    <AppScreen nav={<BottomNav active="community" />}>
      <div className="pt-12 pb-6 px-4" style={{ backgroundColor: CND.sage, color: CND.surface }}>
        <h1 className="text-3xl cnd-display mb-3">The Community Table</h1>
        <p className="text-base opacity-90 mb-6 max-w-[280px] leading-relaxed">
          Good food, shared with neighbors. Take what you need, give what you can.
        </p>
        
        <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-4 flex justify-between items-center shadow-sm">
          <div className="flex flex-col">
            <span className="text-2xl font-bold">312</span>
            <span className="text-xs opacity-90">Meals shared this month</span>
          </div>
          <div className="w-px h-10 bg-white/20"></div>
          <div className="flex flex-col">
            <span className="text-2xl font-bold">48</span>
            <span className="text-xs opacity-90">Neighbors gave back</span>
          </div>
        </div>
      </div>

      <div className="px-4 py-6 bg-gray-50 min-h-screen">
        <h2 className="text-lg font-semibold mb-4" style={{ color: CND.ink }}>Available Today</h2>

        {/* Card 1 */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border mb-4" style={{ borderColor: CND.line }}>
          <div className="flex p-3 gap-3">
            <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
              <img src={IMG.lasagna} alt="Baked Lasagna" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 py-1">
              <div className="flex justify-between items-start mb-1">
                <h3 className="font-semibold text-base" style={{ color: CND.ink }}>Baked Lasagna</h3>
              </div>
              <div className="flex items-center gap-1.5 mb-2">
                <img src={IMG.chefMei} alt="Chef Mei" className="w-5 h-5 rounded-full object-cover" />
                <span className="text-xs font-medium" style={{ color: CND.inkSoft }}>Mei Chen</span>
                <VerifiedBadge />
              </div>
              <div className="flex gap-2 mt-1">
                <Chip tone="gold" size="sm">Pay what you can</Chip>
              </div>
            </div>
          </div>
          <div className="px-4 py-3 bg-gray-50/80 border-t flex justify-between items-center" style={{ borderColor: CND.line }}>
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: CND.inkSoft }}>
              <Clock className="w-3.5 h-3.5" /> Pickup 6–8 PM
            </div>
            <div className="text-xs font-medium" style={{ color: CND.blue }}>
              2 portions left
            </div>
          </div>
          <div className="p-3 border-t" style={{ borderColor: CND.line }}>
            <PrimaryButton className="w-full py-2.5 text-sm">Reserve a plate</PrimaryButton>
          </div>
        </div>

        {/* Card 2 */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border mb-8" style={{ borderColor: CND.line }}>
          <div className="flex p-3 gap-3">
            <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
              <img src={IMG.dumplings} alt="Steamed Dumplings" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 py-1">
              <div className="flex justify-between items-start mb-1">
                <h3 className="font-semibold text-base" style={{ color: CND.ink }}>Steamed Dumplings (8)</h3>
              </div>
              <div className="flex items-center gap-1.5 mb-2">
                <img src={IMG.chefMaria} alt="Chef Maria" className="w-5 h-5 rounded-full object-cover" />
                <span className="text-xs font-medium" style={{ color: CND.inkSoft }}>Maria Alvarez</span>
                <VerifiedBadge />
              </div>
              <div className="flex gap-2 mt-1">
                <Chip tone="sage" size="sm">Free today</Chip>
              </div>
            </div>
          </div>
          <div className="px-4 py-3 bg-gray-50/80 border-t flex justify-between items-center" style={{ borderColor: CND.line }}>
            <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: CND.inkSoft }}>
              <Clock className="w-3.5 h-3.5" /> Ready now
            </div>
            <div className="text-xs font-medium" style={{ color: CND.blue }}>
              1 portion left
            </div>
          </div>
          <div className="p-3 border-t" style={{ borderColor: CND.line }}>
            <PrimaryButton className="w-full py-2.5 text-sm">Reserve a plate</PrimaryButton>
          </div>
        </div>

        {/* Give Forward Card */}
        <div className="rounded-2xl p-6 border text-center shadow-sm" style={{ borderColor: CND.line, backgroundColor: CND.cream }}>
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-4" style={{ backgroundColor: CND.gold + '20', color: CND.gold }}>
            <Heart className="w-6 h-6" fill="currentColor" />
          </div>
          <h3 className="font-semibold text-lg mb-2" style={{ color: CND.ink }}>Give a meal forward</h3>
          <p className="text-sm mb-5 leading-relaxed" style={{ color: CND.inkSoft }}>
            Your contribution helps cover the cost of ingredients for neighbors in need.
          </p>
          <GhostButton className="w-full py-3 text-sm bg-white" style={{ borderColor: CND.gold, color: CND.gold }}>
            Add a little extra
          </GhostButton>
        </div>
        
        <div className="h-6"></div>
      </div>
    </AppScreen>
  );
}
