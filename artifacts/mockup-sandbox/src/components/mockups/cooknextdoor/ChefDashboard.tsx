import React from "react";
import { ChevronRight, TrendingUp, Bell, Calendar, Utensils } from "lucide-react";
import { CND, IMG, AppScreen, ChefBottomNav, TopBar, Chip, PrimaryButton, GhostButton } from "./_shared/kit";

export function ChefDashboard() {
  const chartData = [
    { day: "M", val: 40 },
    { day: "T", val: 65 },
    { day: "W", val: 30 },
    { day: "T", val: 85 },
    { day: "F", val: 120 },
    { day: "S", val: 150 },
    { day: "S", val: 110 },
  ];
  const maxVal = Math.max(...chartData.map((d) => d.val));

  return (
    <AppScreen nav={<ChefBottomNav active="dashboard" />}>
      <div className="px-5 pt-12 pb-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-sm mb-1" style={{ color: CND.inkSoft }}>
              Tuesday, Oct 24
            </p>
            <h1 className="cnd-display text-2xl font-bold" style={{ color: CND.ink }}>
              Good morning, Raj
            </h1>
          </div>
          <div className="relative">
            <div 
              className="w-12 h-12 rounded-full overflow-hidden border-2"
              style={{ borderColor: CND.line }}
            >
              <img src={IMG.chefRaj} className="w-full h-full object-cover" />
            </div>
            <div 
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center border-2 border-white"
              style={{ backgroundColor: CND.red }}
            >
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-8">
          <div className="rounded-2xl p-4 shadow-sm" style={{ backgroundColor: CND.surface }}>
            <p className="text-xs mb-1" style={{ color: CND.inkSoft }}>Orders today</p>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" style={{ color: CND.ink }}>12</span>
              <span className="text-xs mb-1" style={{ color: CND.sage }}>+2</span>
            </div>
          </div>
          <div className="rounded-2xl p-4 shadow-sm" style={{ backgroundColor: CND.surface }}>
            <p className="text-xs mb-1" style={{ color: CND.inkSoft }}>Revenue today</p>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" style={{ color: CND.gold }}>$148.50</span>
            </div>
          </div>
          <div className="rounded-2xl p-4 shadow-sm" style={{ backgroundColor: CND.surface }}>
            <p className="text-xs mb-1" style={{ color: CND.inkSoft }}>Rating</p>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" style={{ color: CND.ink }}>4.8</span>
              <span className="text-xs mb-1" style={{ color: CND.inkSoft }}>★</span>
            </div>
          </div>
          <div className="rounded-2xl p-4 shadow-sm" style={{ backgroundColor: CND.surface }}>
            <p className="text-xs mb-1" style={{ color: CND.inkSoft }}>Meals left</p>
            <div className="flex items-end gap-2">
              <span className="text-2xl font-bold" style={{ color: CND.ink }}>7</span>
              <span className="text-xs mb-1" style={{ color: CND.inkSoft }}>of 25</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5 shadow-sm mb-6" style={{ backgroundColor: CND.surface }}>
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="font-semibold text-lg" style={{ color: CND.ink }}>Weekly Earnings</h2>
              <p className="text-sm font-medium mt-1" style={{ color: CND.inkSoft }}>$600.00 total</p>
            </div>
            <TrendingUp size={20} style={{ color: CND.inkSoft }} />
          </div>
          <div className="flex items-end justify-between h-32 pt-2">
            {chartData.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="w-8 rounded-t-md relative flex justify-end flex-col" style={{ height: '100px' }}>
                  <div 
                    className="w-full rounded-md transition-all duration-500" 
                    style={{ 
                      height: `${(d.val / maxVal) * 100}%`,
                      backgroundColor: i === chartData.length - 1 ? CND.red : CND.gold,
                      opacity: i === chartData.length - 1 ? 1 : 0.6
                    }} 
                  />
                </div>
                <span className="text-xs font-medium" style={{ color: CND.inkSoft }}>{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-between items-center mb-4">
          <h2 className="font-semibold text-lg" style={{ color: CND.ink }}>New Orders</h2>
          <Chip tone="red">2 Action needed</Chip>
        </div>

        <div className="space-y-3 mb-8">
          <div className="rounded-2xl p-4 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-3">
              <div>
                <p className="font-semibold text-sm" style={{ color: CND.ink }}>#4092 • Sarah M.</p>
                <p className="text-xs mt-1" style={{ color: CND.inkSoft }}>Pickup • Today 5:30 PM</p>
              </div>
              <span className="font-bold" style={{ color: CND.ink }}>$19.00</span>
            </div>
            <div className="text-sm mb-4" style={{ color: CND.inkSoft }}>
              2x Butter Chicken
            </div>
            <div className="flex gap-2">
              <div className="flex-1"><GhostButton>Decline</GhostButton></div>
              <div className="flex-1"><PrimaryButton>Accept</PrimaryButton></div>
            </div>
          </div>
          
          <div className="rounded-2xl p-4 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-3">
              <div>
                <p className="font-semibold text-sm" style={{ color: CND.ink }}>#4093 • James T.</p>
                <p className="text-xs mt-1" style={{ color: CND.inkSoft }}>Delivery • Today 6:00 PM</p>
              </div>
              <span className="font-bold" style={{ color: CND.ink }}>$9.00</span>
            </div>
            <div className="text-sm mb-4" style={{ color: CND.inkSoft }}>
              1x Chicken Biryani
            </div>
            <div className="flex gap-2">
              <div className="flex-1"><GhostButton>Decline</GhostButton></div>
              <div className="flex-1"><PrimaryButton>Accept</PrimaryButton></div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5 shadow-sm mb-6 flex items-center justify-between" style={{ backgroundColor: CND.creamDeep }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: CND.surface }}>
              <Calendar size={20} style={{ color: CND.red }} />
            </div>
            <div>
              <p className="font-semibold text-sm" style={{ color: CND.ink }}>Publish tomorrow's menu</p>
              <p className="text-xs mt-1" style={{ color: CND.inkSoft }}>Due by 8:00 PM today</p>
            </div>
          </div>
          <ChevronRight size={20} style={{ color: CND.inkSoft }} />
        </div>

        <div className="rounded-2xl p-4 flex items-center justify-between" style={{ backgroundColor: CND.ink, color: CND.surface }}>
          <div>
            <p className="text-xs text-white/70 mb-1">Available payout</p>
            <p className="font-bold text-lg">$428.75</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-white/70 mb-1">Next deposit</p>
            <p className="font-medium text-sm">Friday</p>
          </div>
        </div>
        
        <div className="h-8"></div>
      </div>
    </AppScreen>
  );
}
