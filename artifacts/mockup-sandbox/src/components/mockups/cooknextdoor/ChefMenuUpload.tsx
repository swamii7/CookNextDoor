import React from "react";
import { AppScreen, ChefBottomNav, PrimaryButton, CND, IMG } from "./_shared/kit";
import { Camera, Plus, ImagePlus, ChevronDown, Check, Clock } from "lucide-react";

export function ChefMenuUpload() {
  return (
    <AppScreen nav={<ChefBottomNav active="menu" />} padded={false}>
      <div className="px-5 pt-6 pb-24">
        <h1 className="cnd-display text-2xl mb-1" style={{ color: CND.ink }}>Today's menu</h1>
        <p className="text-sm mb-6" style={{ color: CND.inkSoft }}>Tuesday, Jul 1</p>

        {/* Add Dish Form */}
        <div className="p-5 rounded-2xl shadow-sm mb-8" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
          <h2 className="font-semibold text-lg mb-4" style={{ color: CND.ink }}>Add a dish</h2>
          
          <button className="w-full h-32 rounded-xl mb-4 flex flex-col items-center justify-center gap-2 border-dashed border-2 bg-neutral-50 hover:bg-neutral-100 transition-colors" style={{ borderColor: CND.line, color: CND.inkSoft }}>
            <ImagePlus size={28} style={{ color: CND.blue }} />
            <span className="text-sm font-medium">Upload photo</span>
          </button>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Dish Name</label>
              <input type="text" placeholder="e.g. Homemade Butter Chicken" className="w-full p-3 rounded-xl border outline-none text-sm" style={{ borderColor: CND.line, backgroundColor: CND.cream }} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Price</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-medium" style={{ color: CND.inkSoft }}>$</span>
                  <input type="number" placeholder="9.50" className="w-full p-3 pl-7 rounded-xl border outline-none text-sm" style={{ borderColor: CND.line, backgroundColor: CND.cream }} />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Quantity</label>
                <div className="flex items-center justify-between p-1.5 rounded-xl border" style={{ borderColor: CND.line, backgroundColor: CND.cream }}>
                  <button className="w-8 h-8 rounded-lg flex items-center justify-center font-medium" style={{ backgroundColor: CND.surface, color: CND.ink }}>-</button>
                  <span className="font-semibold text-sm" style={{ color: CND.ink }}>12</span>
                  <button className="w-8 h-8 rounded-lg flex items-center justify-center font-medium" style={{ backgroundColor: CND.surface, color: CND.ink }}>+</button>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Allergens</label>
              <div className="flex flex-wrap gap-2">
                {["Dairy", "Nuts", "Gluten", "Egg", "Soy", "Shellfish"].map(a => (
                  <button key={a} className="px-3 py-1.5 rounded-full text-xs font-medium border" style={{ borderColor: a === "Dairy" || a === "Nuts" ? CND.blue : CND.line, backgroundColor: a === "Dairy" || a === "Nuts" ? `${CND.blue}10` : CND.surface, color: a === "Dairy" || a === "Nuts" ? CND.blue : CND.inkSoft }}>
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Spice Level</label>
                <div className="relative">
                  <select className="w-full p-3 rounded-xl border outline-none text-sm appearance-none" style={{ borderColor: CND.line, backgroundColor: CND.cream, color: CND.ink }}>
                    <option>Mild</option>
                    <option>Medium</option>
                    <option>Hot</option>
                  </select>
                  <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: CND.inkSoft }} />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider mb-1 block" style={{ color: CND.inkSoft }}>Ready Time</label>
                <div className="relative">
                  <select className="w-full p-3 rounded-xl border outline-none text-sm appearance-none" style={{ borderColor: CND.line, backgroundColor: CND.cream, color: CND.ink }}>
                    <option>5:00 PM</option>
                    <option>5:30 PM</option>
                    <option>6:00 PM</option>
                  </select>
                  <Clock size={16} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: CND.inkSoft }} />
                </div>
              </div>
            </div>
            
            <button className="w-full py-3 rounded-xl font-medium mt-2 flex items-center justify-center gap-2" style={{ backgroundColor: `${CND.red}10`, color: CND.redDeep }}>
              <Plus size={18} /> Add Dish to Menu
            </button>
          </div>
        </div>

        {/* Published Today */}
        <h3 className="font-semibold text-lg mb-4" style={{ color: CND.ink }}>Published today</h3>
        <div className="space-y-4 mb-8">
          
          <div className="flex gap-4 p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <img src={IMG.butterChicken} className="w-20 h-20 rounded-xl object-cover" alt="Butter Chicken" />
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex justify-between items-start mb-1">
                <h4 className="font-semibold text-sm leading-tight" style={{ color: CND.ink }}>Butter Chicken</h4>
                <span className="font-bold text-sm" style={{ color: CND.gold }}>$9.50</span>
              </div>
              <div className="flex items-center justify-between mt-auto">
                <span className="text-xs font-medium px-2 py-1 rounded border" style={{ backgroundColor: `${CND.blue}10`, borderColor: `${CND.blue}20`, color: CND.blue }}>
                  12 left
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="w-8 h-4 rounded-full relative" style={{ backgroundColor: CND.sage }}>
                    <div className="absolute right-0.5 top-0.5 w-3 h-3 rounded-full bg-white shadow-sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-4 p-4 rounded-2xl opacity-60 grayscale-[0.3]" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <img src={IMG.tacos} className="w-20 h-20 rounded-xl object-cover" alt="Tacos" />
            <div className="flex-1 flex flex-col justify-center">
              <div className="flex justify-between items-start mb-1">
                <h4 className="font-semibold text-sm leading-tight" style={{ color: CND.ink }}>Street Tacos (3)</h4>
                <span className="font-bold text-sm" style={{ color: CND.gold }}>$7.00</span>
              </div>
              <div className="flex items-center justify-between mt-auto">
                <span className="text-xs font-medium px-2 py-1 rounded" style={{ backgroundColor: CND.creamDeep, color: CND.inkSoft }}>
                  Sold out
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="w-8 h-4 rounded-full relative" style={{ backgroundColor: CND.creamDeep }}>
                    <div className="absolute left-0.5 top-0.5 w-3 h-3 rounded-full bg-white shadow-sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>
      
      {/* Sticky Publish Button */}
      <div className="fixed bottom-[80px] left-0 right-0 p-4 border-t bg-white/80 backdrop-blur-md" style={{ borderColor: CND.line, maxWidth: 390, margin: '0 auto' }}>
        <PrimaryButton className="w-full flex items-center justify-center gap-2">
          <Check size={18} /> Publish Menu (1 item)
        </PrimaryButton>
      </div>
    </AppScreen>
  );
}
