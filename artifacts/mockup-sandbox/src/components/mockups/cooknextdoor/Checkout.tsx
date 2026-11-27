import React from "react";
import { Plus, Minus, CreditCard, ChevronRight, Gift, ShoppingBag, Bike } from "lucide-react";
import { CND, IMG, AppScreen, TopBar, Chip, PrimaryButton } from "./_shared/kit";

export function Checkout() {
  return (
    <AppScreen bg={CND.cream}>
      <TopBar title="Checkout" />
      
      <div className="px-5 py-6 pb-32">
        <h2 className="cnd-display text-2xl font-semibold text-ink mb-4">From Maria Alvarez</h2>

        {/* Order Items */}
        <div className="bg-surface rounded-2xl shadow-sm border border-line mb-6 overflow-hidden">
          {/* Item 1 */}
          <div className="p-4 flex gap-4 border-b border-line">
            <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0">
              <img src={IMG.tacos} alt="Tacos" className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-col justify-between flex-1 py-0.5">
              <div className="flex justify-between items-start">
                <h3 className="font-medium text-ink text-base">Street Tacos (3)</h3>
                <span className="font-medium text-ink">$14.00</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 bg-creamDeep rounded-full px-3 py-1.5 border border-line">
                  <button className="text-inkSoft"><Minus className="w-4 h-4" /></button>
                  <span className="font-medium text-sm text-ink w-3 text-center">2</span>
                  <button className="text-ink"><Plus className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
          </div>

          {/* Item 2 */}
          <div className="p-4 flex gap-4">
            <div className="w-20 h-20 rounded-xl overflow-hidden flex-shrink-0">
              <img src={IMG.butterChicken} alt="Butter Chicken" className="w-full h-full object-cover" />
            </div>
            <div className="flex flex-col justify-between flex-1 py-0.5">
              <div className="flex justify-between items-start">
                <h3 className="font-medium text-ink text-base">Butter Chicken</h3>
                <span className="font-medium text-ink">$9.50</span>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 bg-creamDeep rounded-full px-3 py-1.5 border border-line">
                  <button className="text-inkSoft"><Minus className="w-4 h-4" /></button>
                  <span className="font-medium text-sm text-ink w-3 text-center">1</span>
                  <button className="text-ink"><Plus className="w-4 h-4" /></button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Fulfillment Toggle */}
        <div className="bg-surface rounded-2xl p-2 shadow-sm border border-line flex mb-4">
          <button className="flex-1 py-2.5 rounded-xl bg-ink text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm">
            <ShoppingBag className="w-4 h-4" /> Pickup
          </button>
          <button className="flex-1 py-2.5 rounded-xl text-inkSoft font-medium text-sm flex items-center justify-center gap-2">
            <Bike className="w-4 h-4" /> Delivery
          </button>
        </div>

        {/* Pickup Info */}
        <div className="bg-surface rounded-2xl p-4 shadow-sm border border-line mb-6">
          <div className="flex justify-between items-center mb-1">
            <h4 className="font-medium text-ink">Today 5:00 PM – 8:00 PM</h4>
          </div>
          <p className="text-sm text-inkSoft">Maple & 5th Ave (0.4 mi away)</p>
          <p className="text-xs text-inkSoft mt-1">Exact address revealed after checkout</p>
        </div>

        {/* Rewards */}
        <div className="bg-[#FFF8E7] rounded-2xl p-4 shadow-sm border border-[#F2DEB4] mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center text-gold">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-medium text-ink text-sm">You have 240 points</h4>
              <p className="text-sm text-gold font-medium mt-0.5">Apply for $2.00 off</p>
            </div>
          </div>
          <button className="w-6 h-6 rounded-full border border-gold/40 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-gold" />
          </button>
        </div>

        {/* Tip */}
        <div className="mb-6">
          <h3 className="font-medium text-ink mb-3">Add a tip for the chef</h3>
          <div className="flex gap-2">
            <button className="flex-1 py-2 rounded-xl bg-surface border border-line text-ink font-medium shadow-sm">10%</button>
            <button className="flex-1 py-2 rounded-xl bg-ink text-white border border-ink font-medium shadow-sm">15%</button>
            <button className="flex-1 py-2 rounded-xl bg-surface border border-line text-ink font-medium shadow-sm">20%</button>
            <button className="flex-1 py-2 rounded-xl bg-surface border border-line text-ink font-medium shadow-sm">Custom</button>
          </div>
        </div>

        {/* Payment */}
        <div className="bg-surface rounded-2xl p-4 shadow-sm border border-line mb-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <CreditCard className="w-6 h-6 text-inkSoft" />
            <div>
              <div className="font-medium text-ink text-sm">Visa ending in 4242</div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-inkSoft" />
        </div>

        {/* Breakdown */}
        <div className="bg-surface rounded-2xl p-5 shadow-sm border border-line mb-6">
          <div className="flex flex-col gap-3 text-sm">
            <div className="flex justify-between text-inkSoft">
              <span>Subtotal</span>
              <span>$23.50</span>
            </div>
            <div className="flex justify-between text-inkSoft">
              <span>Rewards discount</span>
              <span className="text-gold">-$2.00</span>
            </div>
            <div className="flex justify-between text-inkSoft">
              <span>Platform fee</span>
              <span>$1.50</span>
            </div>
            <div className="flex justify-between text-inkSoft">
              <span>Tip (15%)</span>
              <span>$3.53</span>
            </div>
            <div className="w-full h-px bg-line my-1" />
            <div className="flex justify-between font-semibold text-lg text-ink">
              <span>Total</span>
              <span>$26.53</span>
            </div>
          </div>

          <div className="mt-4 bg-sage/10 text-sage px-3 py-2 rounded-lg text-sm font-medium text-center border border-sage/20">
            You saved ~$12 vs restaurants
          </div>
        </div>
      </div>

      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-surface border-t border-line p-4 pb-8 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] z-10 max-w-[390px] mx-auto">
        <PrimaryButton className="w-full flex justify-between items-center px-5 py-4">
          <span className="font-medium text-lg">Place order</span>
          <span className="font-semibold text-lg">$26.53</span>
        </PrimaryButton>
      </div>
    </AppScreen>
  );
}
