import React, { useState } from "react";
import { DollarSign, ArrowRight, TrendingUp, Info } from "lucide-react";
import { CND, AppScreen, ChefBottomNav, PrimaryButton } from "./_shared/kit";

export function ChefEarnings() {
  const [timeframe, setTimeframe] = useState("week");
  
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
    <AppScreen nav={<ChefBottomNav active="earnings" />}>
      <div className="pt-12 pb-6 px-5">
        <h1 className="cnd-display text-2xl font-bold mb-6" style={{ color: CND.ink }}>
          Earnings
        </h1>

        {/* Big Balance Card */}
        <div className="rounded-2xl p-6 shadow-sm mb-8 relative overflow-hidden" style={{ backgroundColor: CND.ink, color: CND.surface }}>
          {/* Decorative background element */}
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full opacity-10 -mr-10 -mt-10" style={{ backgroundColor: CND.gold }}></div>
          
          <div className="relative z-10">
            <p className="text-sm text-white/70 mb-2">Available balance</p>
            <h2 className="text-4xl font-bold mb-1" style={{ color: CND.gold }}>$428.75</h2>
            <p className="text-xs text-white/70 mb-6">Next automatic payout: Friday</p>
            
            <PrimaryButton className="w-full bg-white text-black hover:bg-gray-100 border-0">
              Cash out now
            </PrimaryButton>
          </div>
        </div>

        {/* Toggle */}
        <div className="flex p-1 rounded-xl mb-6" style={{ backgroundColor: CND.creamDeep }}>
          <button 
            className="flex-1 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ 
              backgroundColor: timeframe === "week" ? CND.surface : 'transparent',
              color: timeframe === "week" ? CND.ink : CND.inkSoft,
              boxShadow: timeframe === "week" ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
            }}
            onClick={() => setTimeframe("week")}
          >
            This week
          </button>
          <button 
            className="flex-1 py-2 text-sm font-medium rounded-lg transition-colors"
            style={{ 
              backgroundColor: timeframe === "month" ? CND.surface : 'transparent',
              color: timeframe === "month" ? CND.ink : CND.inkSoft,
              boxShadow: timeframe === "month" ? '0 1px 2px rgba(0,0,0,0.05)' : 'none'
            }}
            onClick={() => setTimeframe("month")}
          >
            This month
          </button>
        </div>

        {/* Chart */}
        <div className="rounded-2xl p-5 shadow-sm mb-6 border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
          <div className="mb-6">
            <h2 className="font-bold text-2xl" style={{ color: CND.ink }}>$600.00</h2>
            <p className="text-sm" style={{ color: CND.inkSoft }}>Total earnings this week</p>
          </div>
          <div className="flex items-end justify-between h-40 pt-4">
            {chartData.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div className="w-8 rounded-t-md relative flex justify-end flex-col" style={{ height: '120px' }}>
                  <div 
                    className="w-full rounded-md transition-all duration-500" 
                    style={{ 
                      height: `${(d.val / maxVal) * 100}%`,
                      backgroundColor: CND.gold,
                      opacity: i === chartData.length - 1 ? 1 : 0.6
                    }} 
                  />
                </div>
                <span className="text-xs font-medium" style={{ color: CND.inkSoft }}>{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Fee Transparency */}
        <div className="mb-8">
          <h3 className="font-bold text-lg mb-4" style={{ color: CND.ink }}>Fee breakdown</h3>
          <div className="rounded-2xl p-5 shadow-sm border" style={{ backgroundColor: CND.cream, borderColor: CND.line }}>
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm font-medium" style={{ color: CND.ink }}>Sample Order (Butter Chicken)</span>
              <span className="text-sm font-medium" style={{ color: CND.ink }}>$9.50</span>
            </div>
            <div className="flex justify-between items-center mb-3">
              <span className="text-sm flex items-center gap-1" style={{ color: CND.inkSoft }}>
                Platform fee (15%) <Info size={14} />
              </span>
              <span className="text-sm" style={{ color: CND.red }}>− $1.43</span>
            </div>
            <div className="h-px w-full my-3" style={{ backgroundColor: CND.line }}></div>
            <div className="flex justify-between items-center">
              <span className="font-bold" style={{ color: CND.ink }}>You earn</span>
              <span className="font-bold text-lg" style={{ color: CND.gold }}>$8.07</span>
            </div>
          </div>
        </div>

        {/* Recent Payouts */}
        <div className="mb-4">
          <h3 className="font-bold text-lg mb-4" style={{ color: CND.ink }}>Recent payouts</h3>
          <div className="space-y-4">
            {[
              { date: "Oct 20", amount: 385.50, status: "Deposited" },
              { date: "Oct 13", amount: 412.25, status: "Deposited" },
              { date: "Oct 6", amount: 298.00, status: "Deposited" }
            ].map((payout, idx) => (
              <div key={idx} className="flex justify-between items-center pb-4 border-b last:border-0" style={{ borderColor: CND.line }}>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-green-50 text-green-600">
                    <DollarSign size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-sm" style={{ color: CND.ink }}>${payout.amount.toFixed(2)}</p>
                    <p className="text-xs mt-0.5" style={{ color: CND.inkSoft }}>{payout.date} • {payout.status}</p>
                  </div>
                </div>
                <ArrowRight size={16} style={{ color: CND.inkSoft }} />
              </div>
            ))}
          </div>
        </div>
        
        <div className="h-8"></div>
      </div>
    </AppScreen>
  );
}
