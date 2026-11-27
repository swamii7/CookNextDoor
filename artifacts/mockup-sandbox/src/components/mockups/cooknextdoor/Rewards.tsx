import React from "react";
import { CND, AppScreen, BottomNav, PrimaryButton, GhostButton, Chip } from "./_shared/kit";
import { Gift, Award, Star, Share2, ChevronRight, Copy, Utensils } from "lucide-react";

export function Rewards() {
  return (
    <AppScreen nav={<BottomNav active="rewards" />} padded>
      <div className="mb-6 mt-2 flex justify-between items-center">
        <h1 className="cnd-display text-3xl" style={{ color: CND.ink }}>Rewards</h1>
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-white shadow-sm border" style={{ borderColor: CND.gold, color: CND.gold }}>
          <Award size={20} />
        </div>
      </div>

      {/* Points Balance */}
      <div className="rounded-3xl p-6 mb-8 relative overflow-hidden" style={{ backgroundColor: CND.ink, color: CND.surface }}>
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <Star size={120} />
        </div>
        <div className="relative z-10">
          <p className="text-sm font-medium opacity-80 mb-1">Your Balance</p>
          <div className="flex items-baseline gap-2 mb-6">
            <h2 className="cnd-display text-5xl" style={{ color: CND.gold }}>240</h2>
            <span className="text-lg opacity-80">points</span>
          </div>

          <div className="mb-2 flex justify-between text-sm">
            <span className="font-medium" style={{ color: CND.gold }}>Silver Tier</span>
            <span className="opacity-80">300 pts</span>
          </div>
          <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden mb-2">
            <div className="h-full rounded-full transition-all" style={{ width: '80%', backgroundColor: CND.gold }}></div>
          </div>
          <p className="text-xs opacity-70">60 points to next reward tier</p>
        </div>
      </div>

      {/* Redeem Rewards */}
      <div className="mb-8">
        <h2 className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: CND.inkSoft }}>Available Rewards</h2>
        <div className="space-y-3">
          <div className="rounded-2xl p-4 flex items-center justify-between border shadow-sm" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: CND.cream, color: CND.gold }}>
                <span className="font-bold text-lg">$2</span>
              </div>
              <div>
                <p className="font-bold" style={{ color: CND.ink }}>$2 Off Any Meal</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>150 points</p>
              </div>
            </div>
            <PrimaryButton className="py-1.5 px-4 text-xs bg-amber-500 hover:bg-amber-600">Redeem</PrimaryButton>
          </div>

          <div className="rounded-2xl p-4 flex items-center justify-between border shadow-sm" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: CND.cream, color: CND.gold }}>
                <Gift size={20} />
              </div>
              <div>
                <p className="font-bold" style={{ color: CND.ink }}>Free Dessert</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>200 points</p>
              </div>
            </div>
            <PrimaryButton className="py-1.5 px-4 text-xs bg-amber-500 hover:bg-amber-600">Redeem</PrimaryButton>
          </div>
          
          <div className="rounded-2xl p-4 flex items-center justify-between border shadow-sm opacity-60" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full flex items-center justify-center bg-gray-100 text-gray-400">
                <span className="font-bold text-lg">$5</span>
              </div>
              <div>
                <p className="font-bold" style={{ color: CND.ink }}>$5 Off Any Meal</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>300 points</p>
              </div>
            </div>
            <div className="px-3 py-1 bg-gray-100 rounded-full text-xs font-medium text-gray-500">Locked</div>
          </div>
        </div>
      </div>

      {/* Refer & Earn */}
      <div className="rounded-3xl p-6 border shadow-sm text-center mb-8" style={{ backgroundColor: CND.cream, borderColor: CND.line }}>
        <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center bg-white" style={{ color: CND.red }}>
          <Share2 size={24} />
        </div>
        <h3 className="cnd-display text-xl mb-2" style={{ color: CND.ink }}>Give $10, Get $10</h3>
        <p className="text-sm mb-4 px-4" style={{ color: CND.inkSoft }}>Invite neighbors to CookNextDoor. You both get $10 when they order.</p>
        
        <div className="flex items-center bg-white rounded-xl border p-1 pl-4" style={{ borderColor: CND.line }}>
          <span className="font-mono font-bold tracking-wider flex-1 text-left" style={{ color: CND.ink }}>NEIGHBOR24</span>
          <button className="p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors" style={{ color: CND.ink }}>
            <Copy size={16} />
          </button>
        </div>
      </div>

      {/* Ways to Earn */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: CND.inkSoft }}>Ways to Earn</h2>
        <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: CND.line }}>
          <div className="p-4 flex items-center justify-between border-b" style={{ borderColor: CND.line }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center" style={{ color: CND.inkSoft }}>
                <Utensils size={16} />
              </div>
              <span className="font-medium text-sm" style={{ color: CND.ink }}>Order a meal</span>
            </div>
            <span className="text-sm font-bold" style={{ color: CND.gold }}>10 pts / $1</span>
          </div>
          <div className="p-4 flex items-center justify-between border-b" style={{ borderColor: CND.line }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center" style={{ color: CND.inkSoft }}>
                <Star size={16} />
              </div>
              <span className="font-medium text-sm" style={{ color: CND.ink }}>Leave a review</span>
            </div>
            <span className="text-sm font-bold" style={{ color: CND.gold }}>25 pts</span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center" style={{ color: CND.inkSoft }}>
                <Award size={16} />
              </div>
              <span className="font-medium text-sm" style={{ color: CND.ink }}>3-week order streak</span>
            </div>
            <span className="text-sm font-bold" style={{ color: CND.gold }}>100 pts</span>
          </div>
        </div>
      </div>
      <div className="h-8"></div>
    </AppScreen>
  );
}
