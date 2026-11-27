import React from "react";
import { AppScreen, TopBar, PrimaryButton, CND, Chip } from "./_shared/kit";
import { CheckCircle2, FileText, Camera, MapPin, CreditCard, ShieldCheck } from "lucide-react";

export function ChefOnboarding() {
  return (
    <AppScreen padded={false}>
      <TopBar title="Become a home chef" />
      
      <div className="px-5 py-6">
        {/* Step Indicator */}
        <div className="flex items-center justify-between mb-8 relative">
          <div className="absolute top-1/2 left-0 w-full h-[2px] -translate-y-1/2" style={{ backgroundColor: CND.line }} />
          
          <div className="relative z-10 flex flex-col items-center gap-1 bg-transparent">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: CND.blue, color: CND.surface }}>✓</div>
            <span className="text-[10px] font-medium" style={{ color: CND.blue }}>Profile</span>
          </div>
          
          <div className="relative z-10 flex flex-col items-center gap-1 bg-transparent">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: CND.blue, color: CND.surface }}>✓</div>
            <span className="text-[10px] font-medium" style={{ color: CND.blue }}>Kitchen</span>
          </div>
          
          <div className="relative z-10 flex flex-col items-center gap-1 bg-transparent">
            <div className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: CND.surface, borderColor: CND.blue, color: CND.blue }}>3</div>
            <span className="text-[10px] font-medium" style={{ color: CND.blue }}>Identity</span>
          </div>
          
          <div className="relative z-10 flex flex-col items-center gap-1 bg-transparent">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: CND.surface, color: CND.inkSoft, border: `1px solid ${CND.line}` }}>4</div>
            <span className="text-[10px] font-medium" style={{ color: CND.inkSoft }}>Payout</span>
          </div>
        </div>

        <h1 className="cnd-display text-2xl mb-2" style={{ color: CND.ink }}>Verification checklist</h1>
        <p className="text-base mb-6" style={{ color: CND.inkSoft }}>
          We verify every chef so neighbors can order with confidence.
        </p>

        <div className="flex flex-col gap-4 mb-8">
          <div className="flex items-center justify-between p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <div className="flex items-center gap-3">
              <CheckCircle2 size={24} style={{ color: CND.blue }} />
              <span className="font-medium" style={{ color: CND.ink }}>Identity verification</span>
            </div>
            <Chip tone="blue">Verified</Chip>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <div className="flex items-center gap-3">
              <FileText size={24} style={{ color: CND.gold }} />
              <span className="font-medium" style={{ color: CND.ink }}>Food handler cert</span>
            </div>
            <Chip tone="gold">In review</Chip>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <div className="flex items-center gap-3">
              <Camera size={24} style={{ color: CND.blue }} />
              <span className="font-medium" style={{ color: CND.ink }}>Kitchen photos</span>
            </div>
            <Chip tone="blue">Verified</Chip>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <div className="flex items-center gap-3">
              <MapPin size={24} style={{ color: CND.blue }} />
              <span className="font-medium" style={{ color: CND.ink }}>Home address</span>
            </div>
            <Chip tone="blue">Verified</Chip>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl" style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}>
            <div className="flex items-center gap-3">
              <CreditCard size={24} style={{ color: CND.inkSoft }} />
              <span className="font-medium" style={{ color: CND.ink }}>Payout account</span>
            </div>
            <Chip tone="neutral">To do</Chip>
          </div>
        </div>

        <div className="p-4 rounded-xl flex gap-3 items-start mb-8" style={{ backgroundColor: `${CND.blue}15` }}>
          <ShieldCheck size={20} className="shrink-0 mt-0.5" style={{ color: CND.blue }} />
          <p className="text-sm leading-relaxed" style={{ color: CND.ink }}>
            <strong className="block mb-1" style={{ color: CND.blue }}>Safety First</strong>
            Your exact home address is only shared with verified neighbors after they place an order.
          </p>
        </div>

        <PrimaryButton className="w-full">Continue setup</PrimaryButton>
      </div>
    </AppScreen>
  );
}
