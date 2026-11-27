import React, { useState } from "react";
import { Check, Clock, AlertTriangle, ChevronRight, CheckCircle2 } from "lucide-react";
import { CND, AppScreen, ChefBottomNav, Chip, PrimaryButton, GhostButton } from "./_shared/kit";

export function ChefOrders() {
  const [activeTab, setActiveTab] = useState("new");

  return (
    <AppScreen nav={<ChefBottomNav active="orders" />}>
      <div className="pt-12 pb-6">
        <div className="px-5 mb-6">
          <h1 className="cnd-display text-2xl font-bold" style={{ color: CND.ink }}>
            Orders
          </h1>
        </div>

        {/* Tabs */}
        <div className="px-5 mb-6 overflow-x-auto no-scrollbar">
          <div className="flex gap-2 min-w-max">
            <button 
              className="px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2"
              style={{ 
                backgroundColor: activeTab === "new" ? CND.ink : CND.creamDeep,
                color: activeTab === "new" ? CND.surface : CND.ink
              }}
              onClick={() => setActiveTab("new")}
            >
              New 
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px]" style={{ backgroundColor: CND.red, color: 'white' }}>3</span>
            </button>
            <button 
              className="px-4 py-2 rounded-full text-sm font-medium transition-colors"
              style={{ 
                backgroundColor: activeTab === "prep" ? CND.ink : CND.creamDeep,
                color: activeTab === "prep" ? CND.surface : CND.ink
              }}
              onClick={() => setActiveTab("prep")}
            >
              Preparing
            </button>
            <button 
              className="px-4 py-2 rounded-full text-sm font-medium transition-colors"
              style={{ 
                backgroundColor: activeTab === "ready" ? CND.ink : CND.creamDeep,
                color: activeTab === "ready" ? CND.surface : CND.ink
              }}
              onClick={() => setActiveTab("ready")}
            >
              Ready
            </button>
            <button 
              className="px-4 py-2 rounded-full text-sm font-medium transition-colors"
              style={{ 
                backgroundColor: activeTab === "done" ? CND.ink : CND.creamDeep,
                color: activeTab === "done" ? CND.surface : CND.ink
              }}
              onClick={() => setActiveTab("done")}
            >
              Done
            </button>
          </div>
        </div>

        <div className="px-5 space-y-4">
          {/* Order 1 */}
          <div className="rounded-2xl p-5 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-lg" style={{ color: CND.ink }}>#4092</h3>
                  <Chip tone="gold">Pickup</Chip>
                </div>
                <p className="text-sm font-medium" style={{ color: CND.inkSoft }}>Sarah M. • Today 5:30 PM</p>
              </div>
              <span className="font-bold text-lg" style={{ color: CND.ink }}>$19.00</span>
            </div>
            
            <div className="border-t border-b py-4 my-4 space-y-3" style={{ borderColor: CND.line }}>
              <div className="flex justify-between text-sm">
                <span className="font-medium" style={{ color: CND.ink }}>2x Butter Chicken</span>
                <span style={{ color: CND.inkSoft }}>$19.00</span>
              </div>
              
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50">
                <AlertTriangle size={16} style={{ color: CND.red }} className="mt-0.5" />
                <p className="text-sm font-medium" style={{ color: CND.red }}>No nuts — allergy</p>
              </div>
            </div>
            
            <div className="flex gap-3">
              <div className="w-1/3">
                <GhostButton>Decline</GhostButton>
              </div>
              <div className="w-2/3">
                <PrimaryButton>Accept Order</PrimaryButton>
              </div>
            </div>
          </div>

          {/* Order 2 */}
          <div className="rounded-2xl p-5 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-lg" style={{ color: CND.ink }}>#4093</h3>
                  <Chip tone="blue">Delivery</Chip>
                </div>
                <p className="text-sm font-medium" style={{ color: CND.inkSoft }}>James T. • Today 6:00 PM</p>
              </div>
              <span className="font-bold text-lg" style={{ color: CND.ink }}>$9.00</span>
            </div>
            
            <div className="border-t border-b py-4 my-4 space-y-3" style={{ borderColor: CND.line }}>
              <div className="flex justify-between text-sm">
                <span className="font-medium" style={{ color: CND.ink }}>1x Chicken Biryani</span>
                <span style={{ color: CND.inkSoft }}>$9.00</span>
              </div>
              <div className="text-sm pl-4" style={{ color: CND.inkSoft }}>
                • Spice: Medium
              </div>
            </div>
            
            <div className="flex gap-3">
              <div className="w-1/3">
                <GhostButton>Decline</GhostButton>
              </div>
              <div className="w-2/3">
                <PrimaryButton>Accept Order</PrimaryButton>
              </div>
            </div>
          </div>
          
          {/* Order 3 */}
          <div className="rounded-2xl p-5 shadow-sm border" style={{ backgroundColor: CND.surface, borderColor: CND.line }}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-lg" style={{ color: CND.ink }}>#4094</h3>
                  <Chip tone="gold">Pickup</Chip>
                </div>
                <p className="text-sm font-medium" style={{ color: CND.inkSoft }}>Emily C. • Today 6:15 PM</p>
              </div>
              <span className="font-bold text-lg" style={{ color: CND.ink }}>$17.00</span>
            </div>
            
            <div className="border-t border-b py-4 my-4 space-y-3" style={{ borderColor: CND.line }}>
              <div className="flex justify-between text-sm">
                <span className="font-medium" style={{ color: CND.ink }}>2x Baked Lasagna</span>
                <span style={{ color: CND.inkSoft }}>$17.00</span>
              </div>
            </div>
            
            <div className="flex gap-3">
              <div className="w-1/3">
                <GhostButton>Decline</GhostButton>
              </div>
              <div className="w-2/3">
                <PrimaryButton>Accept Order</PrimaryButton>
              </div>
            </div>
          </div>
          
          <div className="h-8"></div>
        </div>
      </div>
    </AppScreen>
  );
}
