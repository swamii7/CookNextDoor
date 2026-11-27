import React from "react";
import { CND, IMG, AppScreen, BottomNav, PrimaryButton, GhostButton, Chip } from "./_shared/kit";
import { MapPin, ChefHat, CheckCircle2, Package, Clock, ChevronRight } from "lucide-react";

export function Orders() {
  return (
    <AppScreen nav={<BottomNav active="orders" />} padded>
      <div className="mb-6 mt-2">
        <h1 className="cnd-display text-3xl mb-1" style={{ color: CND.ink }}>Orders</h1>
      </div>

      {/* Active Order */}
      <div className="mb-8">
        <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: CND.inkSoft }}>In Progress</h2>
        <div className="rounded-2xl shadow-sm border overflow-hidden" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
          <div className="p-5 border-b" style={{ borderColor: CND.line }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <img src={IMG.chefMaria} alt="Chef Maria" className="w-10 h-10 rounded-full object-cover" />
                <div>
                  <p className="font-bold text-sm" style={{ color: CND.ink }}>Maria Alvarez</p>
                  <p className="text-xs" style={{ color: CND.inkSoft }}>Order #4928</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: CND.red }}>ETA</p>
                <p className="font-bold text-sm" style={{ color: CND.ink }}>6:00 PM</p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
              <img src={IMG.tacos} alt="Tacos" className="w-12 h-12 rounded-lg object-cover" />
              <div className="flex-1">
                <p className="font-medium text-sm" style={{ color: CND.ink }}>3x Street Tacos</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>Medium spice</p>
              </div>
            </div>
          </div>

          <div className="p-5">
            <div className="relative pl-6 space-y-6">
              <div className="absolute left-2.5 top-2 bottom-2 w-0.5 bg-gray-100 rounded-full"></div>
              <div className="absolute left-2.5 top-2 h-1/2 w-0.5 rounded-full" style={{ backgroundColor: CND.sage }}></div>
              
              <div className="relative">
                <div className="absolute -left-[27px] bg-white rounded-full">
                  <CheckCircle2 size={20} style={{ color: CND.sage }} className="bg-white" fill="white" />
                </div>
                <p className="text-sm font-medium" style={{ color: CND.ink }}>Order placed</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>4:30 PM</p>
              </div>

              <div className="relative">
                <div className="absolute -left-[27px] bg-white rounded-full border-2 p-0.5" style={{ borderColor: CND.sage }}>
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CND.sage }}></div>
                </div>
                <p className="text-sm font-bold" style={{ color: CND.ink }}>Chef is cooking</p>
                <p className="text-xs" style={{ color: CND.inkSoft }}>Maria is preparing your meal</p>
              </div>

              <div className="relative opacity-40">
                <div className="absolute -left-[27px] bg-white rounded-full">
                  <Package size={20} style={{ color: CND.inkSoft }} />
                </div>
                <p className="text-sm font-medium" style={{ color: CND.ink }}>Ready for pickup</p>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 p-4 flex items-center justify-between border-t" style={{ borderColor: CND.line }}>
            <div className="flex items-center gap-2">
              <MapPin size={16} style={{ color: CND.inkSoft }} />
              <span className="text-xs font-medium" style={{ color: CND.ink }}>128 Maple St. (0.3 mi)</span>
            </div>
            <span className="text-xs font-bold" style={{ color: CND.blue }}>Directions</span>
          </div>
        </div>
      </div>

      {/* Past Orders */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: CND.inkSoft }}>Past Orders</h2>
        
        <div className="space-y-4">
          <div className="rounded-2xl p-4 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-3">
                <img src={IMG.dumplings} alt="Dumplings" className="w-12 h-12 rounded-xl object-cover" />
                <div>
                  <p className="font-bold text-sm" style={{ color: CND.ink }}>Steamed Dumplings (8)</p>
                  <p className="text-xs" style={{ color: CND.inkSoft }}>Mei Chen · Oct 18</p>
                </div>
              </div>
              <span className="font-bold text-sm" style={{ color: CND.ink }}>$6.50</span>
            </div>
            <div className="flex gap-2">
              <PrimaryButton className="flex-1 py-2 text-xs">Reorder</PrimaryButton>
              <GhostButton className="flex-1 py-2 text-xs">Rate</GhostButton>
            </div>
          </div>

          <div className="rounded-2xl p-4 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-3">
                <img src={IMG.butterChicken} alt="Butter Chicken" className="w-12 h-12 rounded-xl object-cover" />
                <div>
                  <p className="font-bold text-sm" style={{ color: CND.ink }}>Butter Chicken</p>
                  <p className="text-xs" style={{ color: CND.inkSoft }}>Raj Patel · Oct 12</p>
                </div>
              </div>
              <span className="font-bold text-sm" style={{ color: CND.ink }}>$9.50</span>
            </div>
            <div className="flex gap-2">
              <PrimaryButton className="flex-1 py-2 text-xs">Reorder</PrimaryButton>
              <GhostButton className="flex-1 py-2 text-xs">Rate</GhostButton>
            </div>
          </div>
        </div>
      </div>
      <div className="h-8"></div>
    </AppScreen>
  );
}
