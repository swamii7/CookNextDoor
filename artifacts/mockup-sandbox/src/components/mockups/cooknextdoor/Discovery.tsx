import { Search, Map, List, Bell, ShoppingBag, ChevronDown } from "lucide-react";
import { AppScreen, BottomNav, CND, IMG, Chip, StarRating, VerifiedBadge } from "./_shared/kit";

function MealCard({ image, name, chef, chefImage, rating, price, availability, labels, isVegan = false }: any) {
  return (
    <div className="bg-white rounded-2xl overflow-hidden shadow-sm border mb-4" style={{ borderColor: CND.line }}>
      <div className="relative h-48">
        <img src={image} alt={name} className="w-full h-full object-cover" />
        <div className="absolute top-3 left-3 flex gap-2">
          {isVegan && <Chip tone="sage" size="sm">Vegan</Chip>}
          <div className="bg-white/90 backdrop-blur text-xs font-medium px-2 py-1 rounded-md shadow-sm" style={{ color: CND.ink }}>
            {availability}
          </div>
        </div>
      </div>
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div>
            <h3 className="text-lg font-semibold mb-1" style={{ color: CND.ink }}>{name}</h3>
            <div className="flex items-center gap-2">
              <img src={chefImage} alt={chef} className="w-5 h-5 rounded-full object-cover" />
              <span className="text-sm font-medium" style={{ color: CND.inkSoft }}>{chef}</span>
              <VerifiedBadge />
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold" style={{ color: CND.ink }}>{price}</div>
            <div className="text-xs font-medium mt-0.5" style={{ color: CND.sage }}>~35% less</div>
          </div>
        </div>
        
        <div className="flex items-center justify-between mt-4">
          <StarRating value={rating.value} count={rating.count} />
          <div className="flex gap-1">
            {labels.map((l: string) => <Chip key={l} tone="neutral" size="sm">{l}</Chip>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Discovery() {
  return (
    <AppScreen nav={<BottomNav active="home" />} padded>
      <div className="pt-2 pb-6">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-sm mb-0.5" style={{ color: CND.inkSoft }}>Good evening,</p>
            <button className="flex items-center gap-1 font-semibold text-lg" style={{ color: CND.ink }}>
              Maple Grove · 2 mi <ChevronDown className="w-5 h-5" />
            </button>
          </div>
          <div className="flex gap-4" style={{ color: CND.ink }}>
            <div className="relative cursor-pointer">
              <Bell className="w-6 h-6" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-white" style={{ backgroundColor: CND.red }}></span>
            </div>
            <div className="cursor-pointer">
              <ShoppingBag className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: CND.inkSoft }} />
            <input 
              type="text" 
              placeholder="Search dishes or chefs" 
              className="w-full pl-10 pr-4 py-3 rounded-xl border bg-white focus:outline-none"
              style={{ borderColor: CND.line }}
            />
          </div>
          <div className="flex bg-white rounded-xl border p-1" style={{ borderColor: CND.line }}>
            <button className="px-3 py-2 rounded-lg flex items-center gap-1 shadow-sm" style={{ backgroundColor: CND.cream, color: CND.ink }}>
              <List className="w-4 h-4" />
            </button>
            <button className="px-3 py-2 rounded-lg flex items-center gap-1 text-gray-400">
              <Map className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-2 -mx-4 px-4 scrollbar-hide">
          <span className="text-xs font-semibold shrink-0" style={{ color: CND.inkSoft }}>Within</span>
          <Chip tone="red">2 mi</Chip>
          <Chip tone="neutral">5 mi</Chip>
          <Chip tone="neutral">10 mi</Chip>
          <span className="w-px h-4 shrink-0" style={{ backgroundColor: CND.line }} />
          <Chip tone="gold">Under $8</Chip>
          <Chip tone="blue">Ready now</Chip>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-4 px-4 scrollbar-hide">
          <Chip tone="blue">Indian</Chip>
          <Chip tone="neutral">Mexican</Chip>
          <Chip tone="neutral">Italian</Chip>
          <Chip tone="neutral">Chinese</Chip>
          <Chip tone="sage">Vegan</Chip>
          <Chip tone="neutral">Keto</Chip>
          <Chip tone="neutral">Halal</Chip>
          <Chip tone="neutral">Gluten Free</Chip>
        </div>

        <h2 className="text-xl cnd-display mb-4" style={{ color: CND.ink }}>Cooking near you now</h2>

        <MealCard 
          image={IMG.butterChicken}
          name="Butter Chicken"
          chef="Raj Patel"
          chefImage={IMG.chefRaj}
          rating={{ value: 4.9, count: 128 }}
          price="$9.50"
          availability="Only 3 left"
          labels={["Medium Spice"]}
        />

        <div className="my-6 p-4 rounded-xl flex items-center justify-between" style={{ backgroundColor: CND.sage, color: CND.surface }}>
          <div>
            <h4 className="font-semibold mb-1">The Community Table</h4>
            <p className="text-sm opacity-90">Pay-what-you-can surplus meals.</p>
          </div>
          <button className="px-4 py-2 bg-white rounded-lg text-sm font-medium shadow-sm" style={{ color: CND.sage }}>
            View
          </button>
        </div>

        <MealCard 
          image={IMG.tacos}
          name="Street Tacos (3)"
          chef="Maria Alvarez"
          chefImage={IMG.chefMaria}
          rating={{ value: 4.8, count: 85 }}
          price="$7.00"
          availability="Ready at 6:00 PM"
          labels={["Gluten-free"]}
        />

        <MealCard 
          image={IMG.buddhaBowl}
          name="Vegan Buddha Bowl"
          chef="Nia Thompson"
          chefImage={IMG.chefNia}
          rating={{ value: 4.9, count: 210 }}
          price="$8.00"
          availability="Pickup today 5–8 PM"
          labels={["Nut-free"]}
          isVegan
        />
        
        <div className="h-4"></div>
      </div>
    </AppScreen>
  );
}
