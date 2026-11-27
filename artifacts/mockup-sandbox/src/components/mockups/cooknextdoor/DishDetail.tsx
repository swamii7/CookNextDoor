import React from "react";
import { Share, Heart, Minus, Plus, Flame, Info, InfoIcon } from "lucide-react";
import { CND, IMG, AppScreen, TopBar, VerifiedBadge, StarRating, Chip, PrimaryButton } from "./_shared/kit";

function TimeSlot({ label, sub, active = false }: { label: string; sub: string; active?: boolean }) {
  return (
    <button
      className="shrink-0 rounded-xl px-4 py-2.5 text-left border"
      style={{
        backgroundColor: active ? CND.red : CND.surface,
        borderColor: active ? CND.red : CND.line,
        color: active ? "#FFFFFF" : CND.ink,
        boxShadow: active ? "0 6px 16px rgba(178,58,46,0.22)" : "none",
      }}
    >
      <div className="text-sm font-bold leading-tight">{label}</div>
      <div className="text-[12px] font-medium" style={{ color: active ? "rgba(255,255,255,0.85)" : CND.inkSoft }}>{sub}</div>
    </button>
  );
}

export function DishDetail() {
  return (
    <AppScreen bg={CND.cream}>
      <TopBar 
        right={
          <div className="flex items-center gap-4 text-ink">
            <Share className="w-5 h-5" />
            <Heart className="w-5 h-5" />
          </div>
        }
      />

      <div className="pb-32">
        {/* Hero Photo */}
        <div className="w-full aspect-[4/3]">
          <img src={IMG.butterChicken} alt="Butter Chicken" className="w-full h-full object-cover" />
        </div>

        <div className="px-6 pt-6">
          {/* Title & Price */}
          <div className="flex justify-between items-start gap-4">
            <h1 className="cnd-display text-3xl font-semibold text-ink leading-tight">Butter Chicken</h1>
            <div className="text-right">
              <div className="text-2xl font-bold text-ink">$9.50</div>
            </div>
          </div>

          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-green-50 border border-green-200 text-green-800 rounded-full text-sm font-medium">
            <InfoIcon className="w-4 h-4" />
            ~35% less than restaurants
          </div>

          {/* Chef Row */}
          <div className="mt-6 flex items-center gap-3 pb-6 border-b border-line">
            <div className="w-12 h-12 rounded-full overflow-hidden border border-line">
              <img src={IMG.chefMaria} alt="Maria Alvarez" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-ink">Maria Alvarez</span>
                <VerifiedBadge />
              </div>
              <div className="mt-0.5">
                <StarRating value={4.9} count={128} />
              </div>
            </div>
          </div>

          {/* Availability */}
          <div className="mt-6 flex items-center gap-2">
            <Chip tone="sage">Only 3 left</Chip>
            <Chip tone="gold">Ready at 6:00 PM</Chip>
          </div>

          {/* Description */}
          <p className="mt-5 text-ink leading-relaxed text-[15px]">
            Rich, creamy, and packed with flavor. Slow-cooked marinated chicken in a spiced tomato and butter sauce. Comes with a side of freshly baked garlic naan and basmati rice.
          </p>

          {/* Fulfillment + Scheduling */}
          <div className="mt-7">
            <div className="text-sm font-semibold mb-2 text-ink">How would you like it?</div>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl" style={{ backgroundColor: CND.creamDeep }}>
              <button className="rounded-xl py-2.5 text-sm font-semibold text-ink" style={{ backgroundColor: CND.surface, boxShadow: "0 1px 3px rgba(0,0,0,0.10)" }}>
                Pickup · Free
              </button>
              <button className="rounded-xl py-2.5 text-sm font-semibold" style={{ color: CND.inkSoft }}>
                Delivery · $2.50
              </button>
            </div>

            <div className="text-sm font-semibold mt-5 mb-2 text-ink">Schedule a time</div>
            <div className="flex gap-2 overflow-x-auto -mx-6 px-6 pb-1 scrollbar-hide">
              <TimeSlot label="ASAP" sub="Ready 6:00 PM" active />
              <TimeSlot label="Today" sub="6:30 PM" />
              <TimeSlot label="Today" sub="7:00 PM" />
              <TimeSlot label="Tomorrow" sub="12:30 PM" />
            </div>
          </div>

          {/* Transparency Section */}
          <div className="mt-8 bg-surface rounded-2xl p-5 shadow-sm border border-line">
            <h3 className="font-semibold text-ink text-lg mb-4">Transparency</h3>
            
            <div className="flex flex-col gap-4">
              <div>
                <div className="text-sm text-inkSoft mb-1.5">Ingredients</div>
                <p className="text-ink text-sm leading-relaxed">Chicken thigh, tomatoes, butter, heavy cream, garlic, ginger, garam masala, turmeric, cumin, coriander.</p>
              </div>

              <div>
                <div className="text-sm text-inkSoft mb-2">Allergens</div>
                <div className="flex flex-wrap gap-2">
                  <Chip tone="red">Contains: dairy</Chip>
                  <Chip tone="neutral">Nut-free facility</Chip>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line">
                <div>
                  <div className="text-sm text-inkSoft mb-1">Spice level</div>
                  <div className="font-medium text-ink text-sm">Medium</div>
                </div>
                <div className="flex gap-1">
                  <Flame className="w-5 h-5 text-orange-500 fill-current" />
                  <Flame className="w-5 h-5 text-orange-500 fill-current" />
                  <Flame className="w-5 h-5 text-orange-500 fill-current" />
                  <Flame className="w-5 h-5 text-gray-200" />
                  <Flame className="w-5 h-5 text-gray-200" />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-line">
                <div>
                  <div className="text-sm text-inkSoft mb-1">Portion size</div>
                  <div className="font-medium text-ink text-sm">1 generous serving (16 oz)</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-inkSoft mb-1">Est. Calories</div>
                  <div className="font-medium text-ink text-sm">~680 kcal</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-surface border-t border-line p-4 pb-8 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-10 max-w-[390px] mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 bg-creamDeep rounded-full px-4 py-2 border border-line">
            <button className="text-inkSoft hover:text-ink">
              <Minus className="w-5 h-5" />
            </button>
            <span className="font-semibold text-lg text-ink w-4 text-center">1</span>
            <button className="text-ink hover:text-ink">
              <Plus className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1">
            <PrimaryButton className="w-full flex justify-between items-center px-5">
              <span>Add to cart</span>
              <span>$9.50</span>
            </PrimaryButton>
          </div>
        </div>
      </div>
    </AppScreen>
  );
}
