import React from "react";
import { AppScreen, ChefBottomNav, PrimaryButton, CND, IMG, Chip } from "./_shared/kit";
import { Camera, Plus, MapPin, Clock } from "lucide-react";

export function ChefEditProfile() {
  return (
    <AppScreen nav={<ChefBottomNav active="profile" />} padded={false}>
      {/* Cover Photo */}
      <div className="relative h-48 w-full bg-neutral-200">
        <img src={IMG.kitchen} alt="Kitchen Cover" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-black/20" />
        <button className="absolute top-4 right-4 p-2 rounded-full bg-white/90 shadow-sm backdrop-blur-sm">
          <Camera size={20} style={{ color: CND.ink }} />
        </button>
      </div>

      <div className="px-5 pb-8 relative -mt-12">
        {/* Avatar */}
        <div className="relative inline-block mb-4">
          <img src={IMG.chefRaj} alt="Raj Patel" className="w-24 h-24 rounded-full border-4 object-cover" style={{ borderColor: CND.cream }} />
          <button className="absolute bottom-0 right-0 p-1.5 rounded-full shadow-sm" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <Camera size={14} style={{ color: CND.ink }} />
          </button>
        </div>

        {/* Name & Basic Info */}
        <div className="mb-6">
          <label className="text-xs font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: CND.inkSoft }}>Display Name</label>
          <input 
            type="text" 
            defaultValue="Raj Patel" 
            className="w-full text-xl font-medium p-3 rounded-xl outline-none"
            style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}`, color: CND.ink }}
          />
        </div>

        {/* Cuisines */}
        <div className="mb-6">
          <label className="text-xs font-semibold uppercase tracking-wider mb-2 block" style={{ color: CND.inkSoft }}>Cuisine Tags</label>
          <div className="flex flex-wrap gap-2">
            <div className="px-3 py-1.5 rounded-full text-sm font-medium" style={{ backgroundColor: `${CND.red}15`, color: CND.redDeep }}>North Indian</div>
            <div className="px-3 py-1.5 rounded-full text-sm font-medium" style={{ backgroundColor: `${CND.sage}15`, color: CND.sage }}>Vegetarian-friendly</div>
            <button className="px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1 border-dashed border-2" style={{ borderColor: CND.line, color: CND.inkSoft }}>
              <Plus size={14} /> Add
            </button>
          </div>
        </div>

        {/* Bio */}
        <div className="mb-6">
          <label className="text-xs font-semibold uppercase tracking-wider mb-1.5 block" style={{ color: CND.inkSoft }}>About You</label>
          <textarea 
            rows={4}
            className="w-full p-3 rounded-xl outline-none text-sm leading-relaxed"
            style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}`, color: CND.ink }}
            defaultValue="Hi neighbors! I learned to cook in my grandmother's kitchen in Punjab. I'm passionate about sharing authentic, home-style North Indian meals that you won't find in restaurants. Everything is made from scratch with fresh ground spices."
          />
        </div>

        {/* Logistics */}
        <div className="mb-8 p-4 rounded-2xl space-y-4" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full" style={{ backgroundColor: `${CND.blue}15`, color: CND.blue }}>
                <Clock size={20} />
              </div>
              <div>
                <div className="font-medium text-sm" style={{ color: CND.ink }}>Typical Pickup Window</div>
                <div className="text-xs" style={{ color: CND.inkSoft }}>Weekdays 5–8 PM</div>
              </div>
            </div>
            <button className="text-sm font-medium" style={{ color: CND.blue }}>Edit</button>
          </div>
          
          <div className="h-px w-full" style={{ backgroundColor: CND.line }} />
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full" style={{ backgroundColor: `${CND.gold}15`, color: CND.gold }}>
                <MapPin size={20} />
              </div>
              <div>
                <div className="font-medium text-sm" style={{ color: CND.ink }}>Delivery Radius</div>
                <div className="text-xs" style={{ color: CND.inkSoft }}>2 miles</div>
              </div>
            </div>
            <button className="text-sm font-medium" style={{ color: CND.blue }}>Edit</button>
          </div>
        </div>

        {/* Kitchen Gallery */}
        <div className="mb-8">
          <label className="text-xs font-semibold uppercase tracking-wider mb-2 block" style={{ color: CND.inkSoft }}>Kitchen & Food Gallery</label>
          <div className="grid grid-cols-3 gap-2">
            <img src={IMG.kitchen} className="w-full aspect-square rounded-xl object-cover border" style={{ borderColor: CND.line }} alt="Gallery 1" />
            <img src={IMG.butterChicken} className="w-full aspect-square rounded-xl object-cover border" style={{ borderColor: CND.line }} alt="Gallery 2" />
            <img src={IMG.biryani} className="w-full aspect-square rounded-xl object-cover border" style={{ borderColor: CND.line }} alt="Gallery 3" />
            <button className="w-full aspect-square rounded-xl flex flex-col items-center justify-center gap-1 border-dashed border-2" style={{ borderColor: CND.line, color: CND.inkSoft }}>
              <Plus size={20} />
              <span className="text-xs font-medium">Add Photo</span>
            </button>
          </div>
        </div>

        <PrimaryButton className="w-full">Save profile</PrimaryButton>
      </div>
    </AppScreen>
  );
}
