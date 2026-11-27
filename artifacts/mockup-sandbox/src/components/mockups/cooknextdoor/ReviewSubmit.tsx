import React from "react";
import { CND, IMG, AppScreen, TopBar, PrimaryButton, Chip } from "./_shared/kit";
import { Star, Camera, Plus, Check } from "lucide-react";

export function ReviewSubmit() {
  const tags = ["Delicious", "Fresh ingredients", "Great portion", "On time", "Well packaged", "Accurate spice"];

  return (
    <AppScreen>
      <TopBar title="Rate your meal" />
      
      <div className="px-5 py-6 flex-1 overflow-y-auto">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="relative mb-4">
            <img src={IMG.tacos} alt="Street Tacos" className="w-24 h-24 rounded-full object-cover shadow-sm border-4 border-white" />
            <img src={IMG.chefMaria} alt="Chef Maria" className="w-8 h-8 rounded-full object-cover border-2 border-white absolute bottom-0 right-0 shadow-sm" />
          </div>
          <h2 className="cnd-display text-2xl mb-1" style={{ color: CND.ink }}>Street Tacos (3)</h2>
          <p className="text-sm" style={{ color: CND.inkSoft }}>Prepared by Maria Alvarez</p>
        </div>

        {/* Star Rating */}
        <div className="flex justify-center gap-2 mb-8">
          {[1, 2, 3, 4, 5].map((star) => (
            <button key={star} className="p-1 transition-transform hover:scale-110">
              <Star size={36} fill={CND.gold} color={CND.gold} />
            </button>
          ))}
        </div>

        {/* Quick Tags */}
        <div className="mb-8">
          <p className="text-sm font-bold uppercase tracking-wider mb-3 text-center" style={{ color: CND.inkSoft }}>What went well?</p>
          <div className="flex flex-wrap justify-center gap-2">
            {tags.map((tag, i) => (
              <button 
                key={tag} 
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${i < 2 ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* Written Review */}
        <div className="mb-6">
          <textarea 
            className="w-full rounded-2xl p-4 border bg-gray-50 text-sm placeholder:text-gray-400 focus:outline-none focus:border-gray-300 focus:bg-white transition-colors resize-none"
            rows={4}
            placeholder="Tell your neighbors what you loved about this meal..."
            style={{ borderColor: CND.line, color: CND.ink }}
          ></textarea>
        </div>

        {/* Photos */}
        <div className="mb-8">
          <p className="text-sm font-bold mb-3" style={{ color: CND.ink }}>Add Photos <span className="font-normal text-xs ml-1" style={{ color: CND.inkSoft }}>(Optional)</span></p>
          <div className="flex gap-3">
            <button className="w-20 h-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 hover:bg-gray-50 transition-colors" style={{ borderColor: CND.line, color: CND.inkSoft }}>
              <Camera size={20} />
              <span className="text-xs font-medium">Add</span>
            </button>
            <div className="w-20 h-20 rounded-xl bg-gray-100"></div>
            <div className="w-20 h-20 rounded-xl bg-gray-100"></div>
          </div>
        </div>

        {/* Trust/Accuracy Toggle */}
        <div className="rounded-xl p-4 flex items-center justify-between mb-8" style={{ backgroundColor: CND.cream }}>
          <div>
            <p className="font-bold text-sm" style={{ color: CND.ink }}>Accurate information?</p>
            <p className="text-xs" style={{ color: CND.inkSoft }}>Allergen and spice info was correct</p>
          </div>
          <div className="w-12 h-6 rounded-full p-1 cursor-pointer transition-colors" style={{ backgroundColor: CND.sage }}>
            <div className="w-4 h-4 rounded-full bg-white shadow-sm ml-auto"></div>
          </div>
        </div>

        {/* Tip (Optional) */}
        <div className="border-t pt-6 mb-8" style={{ borderColor: CND.line }}>
          <p className="text-sm font-bold mb-3 text-center" style={{ color: CND.ink }}>Tip Maria again?</p>
          <div className="flex justify-center gap-3">
            <button className="px-5 py-2 rounded-xl border font-medium text-sm hover:bg-gray-50" style={{ borderColor: CND.line, color: CND.ink }}>No tip</button>
            <button className="px-5 py-2 rounded-xl border font-bold text-sm" style={{ borderColor: CND.gold, backgroundColor: CND.cream, color: CND.ink }}>$2.00</button>
            <button className="px-5 py-2 rounded-xl border font-medium text-sm hover:bg-gray-50" style={{ borderColor: CND.line, color: CND.ink }}>$3.00</button>
            <button className="px-5 py-2 rounded-xl border font-medium text-sm hover:bg-gray-50" style={{ borderColor: CND.line, color: CND.ink }}>Custom</button>
          </div>
        </div>
      </div>

      <div className="p-5 border-t bg-white" style={{ borderColor: CND.line }}>
        <PrimaryButton className="w-full py-4 text-base">Submit review</PrimaryButton>
      </div>
    </AppScreen>
  );
}
