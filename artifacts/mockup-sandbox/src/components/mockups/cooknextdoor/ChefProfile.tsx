import React from "react";
import { Heart, Share, MapPin, CheckCircle2, ShieldCheck, Award, Plus, Clock } from "lucide-react";
import { CND, IMG, AppScreen, TopBar, VerifiedBadge, StarRating, Chip } from "./_shared/kit";

export function ChefProfile() {
  return (
    <AppScreen bg={CND.cream}>
      <TopBar 
        right={
          <div className="flex items-center gap-4 text-ink">
            <Heart className="w-5 h-5" />
            <Share className="w-5 h-5" />
          </div>
        }
      />
      
      {/* Cover & Avatar */}
      <div className="relative">
        <div className="h-40 w-full">
          <img src={IMG.kitchen} alt="Kitchen" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        </div>
        <div className="absolute -bottom-10 left-6">
          <div className="w-24 h-24 rounded-full border-4 border-cream overflow-hidden bg-surface shadow-sm">
            <img src={IMG.chefMaria} alt="Maria Alvarez" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>

      <div className="px-6 pt-12 pb-6">
        {/* Header Info */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="cnd-display text-3xl font-semibold text-ink">Maria Alvarez</h1>
            <VerifiedBadge />
          </div>
          <p className="text-inkSoft text-base">Oaxacan home cooking</p>
          <div className="flex items-center gap-2 mt-1">
            <StarRating value={4.9} count={128} />
          </div>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3 mt-5 text-sm text-inkSoft">
          <div className="flex items-center gap-1.5 bg-surface px-3 py-1.5 rounded-full shadow-sm border border-line">
            <span className="font-medium text-ink">1,240</span> meals
          </div>
          <div className="flex items-center gap-1.5 bg-surface px-3 py-1.5 rounded-full shadow-sm border border-line">
            <span className="font-medium text-ink">3 yrs</span> cooking
          </div>
          <div className="flex items-center gap-1.5 bg-surface px-3 py-1.5 rounded-full shadow-sm border border-line">
            <Clock className="w-3.5 h-3.5" />
            ~20 min
          </div>
        </div>

        {/* Bio */}
        <p className="mt-5 text-ink leading-relaxed">
          Sharing my grandmother's recipes from Oaxaca. Everything is made from scratch daily, using fresh ingredients from our local farmer's market.
        </p>

        {/* Trust Panel */}
        <div className="mt-6 bg-blue/5 border border-blue/20 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-center gap-3 text-sm text-blue">
            <ShieldCheck className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium">Kitchen verified & inspected</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-blue">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium">ID verified</span>
          </div>
          <div className="flex items-center gap-3 text-sm text-blue">
            <Award className="w-5 h-5 flex-shrink-0" />
            <span className="font-medium">Food handler certified</span>
          </div>
        </div>

        <div className="w-full h-px bg-line my-8" />

        {/* Menu */}
        <div>
          <h2 className="cnd-display text-2xl font-semibold text-ink mb-5">Today's Menu</h2>
          
          <div className="flex flex-col gap-4">
            {/* Meal 1 */}
            <div className="bg-surface rounded-2xl p-3 flex gap-4 shadow-sm border border-line">
              <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
                <img src={IMG.tacos} alt="Street Tacos" className="w-full h-full object-cover" />
              </div>
              <div className="flex flex-col justify-between flex-1 py-1">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-ink text-lg leading-tight">Street Tacos (3)</h3>
                    <button className="w-8 h-8 rounded-full bg-red text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-inkSoft text-sm mt-0.5">Authentic carnitas</p>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-semibold text-ink text-lg">$7.00</span>
                  <Chip tone="sage">Only 3 left</Chip>
                </div>
              </div>
            </div>

            {/* Meal 2 */}
            <div className="bg-surface rounded-2xl p-3 flex gap-4 shadow-sm border border-line">
              <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
                <img src={IMG.butterChicken} alt="Butter Chicken" className="w-full h-full object-cover" />
              </div>
              <div className="flex flex-col justify-between flex-1 py-1">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-ink text-lg leading-tight">Butter Chicken</h3>
                    <button className="w-8 h-8 rounded-full bg-red text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-inkSoft text-sm mt-0.5">With garlic naan</p>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-semibold text-ink text-lg">$9.50</span>
                  <Chip tone="neutral">Contains: dairy</Chip>
                </div>
              </div>
            </div>

            {/* Meal 3 */}
            <div className="bg-surface rounded-2xl p-3 flex gap-4 shadow-sm border border-line opacity-70 grayscale-[30%]">
              <div className="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
                <img src={IMG.biryani} alt="Chicken Biryani" className="w-full h-full object-cover" />
              </div>
              <div className="flex flex-col justify-between flex-1 py-1">
                <div>
                  <div className="flex justify-between items-start">
                    <h3 className="font-semibold text-ink text-lg leading-tight">Chicken Biryani</h3>
                  </div>
                  <p className="text-inkSoft text-sm mt-0.5">Spiced rice dish</p>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-semibold text-ink text-lg">$9.00</span>
                  <Chip tone="neutral">Sold out</Chip>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-8 bg-surface rounded-2xl p-5 shadow-sm border border-line flex gap-4 items-center">
          <div className="w-12 h-12 rounded-full bg-creamDeep flex items-center justify-center text-ink flex-shrink-0">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-medium text-ink">Pickup location</h4>
            <p className="text-sm text-inkSoft mt-0.5">Maple & 5th Ave (Exact address provided after order)</p>
          </div>
        </div>

      </div>
    </AppScreen>
  );
}
