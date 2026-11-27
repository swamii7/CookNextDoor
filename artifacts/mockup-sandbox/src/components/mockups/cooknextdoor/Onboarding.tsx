import { MapPin, Search, Navigation } from "lucide-react";
import { AppScreen, CND, IMG, Chip, PrimaryButton } from "./_shared/kit";

export function Onboarding() {
  return (
    <AppScreen padded>
      <div className="flex flex-col h-full">
        <div className="mb-6 pt-4">
          <h1 className="text-3xl cnd-display mb-2" style={{ color: CND.ink }}>Let's find your neighborhood table</h1>
          <p className="text-sm" style={{ color: CND.inkSoft }}>Discover home-cooked meals from verified neighbors.</p>
        </div>

        <div className="relative rounded-2xl overflow-hidden mb-6 h-48 border" style={{ borderColor: CND.line }}>
          <img src={IMG.map} alt="Neighborhood map" className="w-full h-full object-cover" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="bg-white p-3 rounded-full shadow-lg" style={{ color: CND.red }}>
              <MapPin className="w-6 h-6" fill="currentColor" />
            </div>
          </div>
        </div>

        <div className="space-y-4 mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: CND.inkSoft }} />
            <input 
              type="text" 
              placeholder="Enter your address" 
              className="w-full pl-12 pr-4 py-4 rounded-xl border bg-white focus:outline-none focus:ring-2"
              style={{ borderColor: CND.line, "--tw-ring-color": CND.red } as any}
              defaultValue="742 Evergreen Terrace"
            />
          </div>
          
          <button className="flex items-center gap-3 w-full p-4 rounded-xl border bg-white" style={{ borderColor: CND.line, color: CND.blue }}>
            <Navigation className="w-5 h-5" />
            <span className="font-medium">Use my current location</span>
          </button>
        </div>

        <div className="mb-8">
          <h3 className="font-semibold mb-3" style={{ color: CND.ink }}>Delivery Radius</h3>
          <div className="flex gap-2">
            <Chip tone="neutral">1 mi</Chip>
            <Chip tone="blue">2 mi</Chip>
            <Chip tone="neutral">5 mi</Chip>
          </div>
        </div>

        <div className="mb-auto">
          <h3 className="font-semibold mb-3" style={{ color: CND.ink }}>Dietary Preferences</h3>
          <div className="flex flex-wrap gap-2">
            <Chip tone="neutral">Vegetarian</Chip>
            <Chip tone="sage">Vegan</Chip>
            <Chip tone="neutral">Halal</Chip>
            <Chip tone="neutral">Gluten-free</Chip>
            <Chip tone="neutral">Nut-free</Chip>
          </div>
        </div>

        <div className="pt-6 mt-6 border-t" style={{ borderColor: CND.line }}>
          <PrimaryButton className="w-full py-4 text-lg">Show meals near me</PrimaryButton>
          <p className="text-center text-sm mt-3" style={{ color: CND.inkSoft }}>Only verified home chefs</p>
        </div>
      </div>
    </AppScreen>
  );
}
