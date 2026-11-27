import React from "react";
import { CND, IMG, AppScreen, BottomNav, Chip, PrimaryButton, GhostButton } from "./_shared/kit";
import { PauseCircle, FastForward, Settings, Check, Clock } from "lucide-react";

export function Subscriptions() {
  return (
    <AppScreen nav={<BottomNav active="orders" />} padded>
      <div className="mb-4 mt-2">
        <h1 className="cnd-display text-3xl mb-1" style={{ color: CND.ink }}>Tiffin plans</h1>
        <p style={{ color: CND.inkSoft }}>Set it and forget it. Fresh meals on repeat.</p>
      </div>

      {/* Plan cadence toggle */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl mb-6" style={{ backgroundColor: CND.creamDeep }}>
        <button className="rounded-xl py-2 text-sm font-semibold text-ink" style={{ backgroundColor: CND.surface, boxShadow: "0 1px 3px rgba(0,0,0,0.10)" }}>Weekly</button>
        <button className="rounded-xl py-2 text-sm font-semibold" style={{ color: CND.inkSoft }}>Monthly</button>
        <button className="rounded-xl py-2 text-sm font-semibold" style={{ color: CND.inkSoft }}>Office Lunch</button>
      </div>

      {/* Active Subscription */}
      <div className="mb-8">
        <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: CND.inkSoft }}>Active Plan</h2>
        <div 
          className="rounded-2xl p-5 shadow-sm border"
          style={{ backgroundColor: CND.surface, borderColor: CND.line }}
        >
          <div className="flex items-start gap-4 mb-4">
            <img src={IMG.chefRaj} alt="Raj Patel" className="w-12 h-12 rounded-full object-cover border-2" style={{ borderColor: CND.cream }} />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="font-bold" style={{ color: CND.ink }}>Raj Patel</span>
                <Chip tone="gold">Active</Chip>
              </div>
              <h3 className="font-bold text-lg leading-tight mb-1" style={{ color: CND.ink }}>Weekday Lunch</h3>
              <p className="text-sm" style={{ color: CND.inkSoft }}>5 meals/wk · Delivery Tue, 9AM</p>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-3 mb-4 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: CND.cream, color: CND.gold }}>
              <Clock size={16} />
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: CND.inkSoft }}>Next Delivery</p>
              <p className="text-sm font-bold" style={{ color: CND.ink }}>Tomorrow, Oct 24</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
              <PauseCircle size={20} style={{ color: CND.inkSoft }} />
              <span className="text-xs font-medium" style={{ color: CND.ink }}>Pause</span>
            </button>
            <button className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
              <FastForward size={20} style={{ color: CND.inkSoft }} />
              <span className="text-xs font-medium" style={{ color: CND.ink }}>Skip Next</span>
            </button>
            <button className="flex flex-col items-center justify-center gap-1 py-2 rounded-xl border border-gray-100 hover:bg-gray-50 transition-colors">
              <Settings size={20} style={{ color: CND.inkSoft }} />
              <span className="text-xs font-medium" style={{ color: CND.ink }}>Manage</span>
            </button>
          </div>
        </div>
      </div>

      {/* Available Plans */}
      <div className="mb-6">
        <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: CND.inkSoft }}>Explore Plans</h2>
        
        <div className="space-y-4">
          <div className="rounded-2xl p-5 shadow-sm border border-gray-100" style={{ backgroundColor: CND.surface }}>
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold text-lg" style={{ color: CND.ink }}>Family Dinner</h3>
              <span className="font-bold text-lg" style={{ color: CND.red }}>$52<span className="text-sm font-normal" style={{ color: CND.inkSoft }}>/wk</span></span>
            </div>
            <p className="text-sm mb-3" style={{ color: CND.inkSoft }}>4 family-sized dinners. Save 20% vs ordering individually.</p>
            <GhostButton className="w-full text-sm">View Menu Options</GhostButton>
          </div>

          <div className="rounded-2xl p-5 shadow-sm border border-gray-100" style={{ backgroundColor: CND.surface }}>
            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg" style={{ color: CND.ink }}>Veggie Box</h3>
                <Chip tone="sage">Vegan</Chip>
              </div>
              <span className="font-bold text-lg" style={{ color: CND.red }}>$34<span className="text-sm font-normal" style={{ color: CND.inkSoft }}>/wk</span></span>
            </div>
            <p className="text-sm mb-3" style={{ color: CND.inkSoft }}>5 fresh vegan meals. Perfect for healthy lunches.</p>
            <GhostButton className="w-full text-sm">View Menu Options</GhostButton>
          </div>

          <div className="rounded-2xl p-5 shadow-sm border border-gray-100" style={{ backgroundColor: CND.surface }}>
            <div className="flex justify-between items-start mb-2">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg" style={{ color: CND.ink }}>Office Lunch</h3>
                <Chip tone="blue">For teams</Chip>
              </div>
              <span className="font-bold text-lg" style={{ color: CND.red }}>$180<span className="text-sm font-normal" style={{ color: CND.inkSoft }}>/mo</span></span>
            </div>
            <p className="text-sm mb-3" style={{ color: CND.inkSoft }}>20 weekday lunches delivered to your office. Rotating neighborhood chefs.</p>
            <GhostButton className="w-full text-sm">View Menu Options</GhostButton>
          </div>
        </div>
      </div>

      {/* Benefits */}
      <div className="rounded-2xl p-5" style={{ backgroundColor: CND.cream }}>
        <h3 className="font-bold mb-4" style={{ color: CND.ink }}>Why Subscribe?</h3>
        <ul className="space-y-3">
          {[
            "Same trusted neighbor chef every week",
            "Cheaper per meal (~15-20% savings)",
            "Skip or pause anytime, zero fees"
          ].map((benefit, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <div className="mt-0.5 w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: CND.sage, color: '#fff' }}>
                <Check size={12} />
              </div>
              <span style={{ color: CND.ink }}>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="h-8"></div>
    </AppScreen>
  );
}
