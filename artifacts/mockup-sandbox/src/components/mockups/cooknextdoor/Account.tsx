import React from "react";
import { AppScreen, BottomNav, CND, TopBar, Chip } from "./_shared/kit";
import { 
  MapPin, CreditCard, Apple, Bell, Clock, Award, Users, Share, 
  HelpCircle, Info, ChevronRight, LogOut, ChefHat, User
} from "lucide-react";
import { Switch } from "@/components/ui/switch";

function SettingRow({ icon: Icon, label, right, destructive = false }: { icon: any, label: string, right?: React.ReactNode, destructive?: boolean }) {
  return (
    <div className="flex items-center justify-between py-4 border-b last:border-0" style={{ borderColor: CND.line }}>
      <div className="flex items-center gap-3">
        <Icon size={20} style={{ color: destructive ? CND.red : CND.inkSoft }} />
        <span className="font-medium text-[15px]" style={{ color: destructive ? CND.red : CND.ink }}>{label}</span>
      </div>
      <div className="flex items-center gap-2">
        {right}
        {!right && <ChevronRight size={20} style={{ color: CND.inkSoft }} opacity={0.5} />}
      </div>
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h3 className="text-sm font-semibold uppercase tracking-wider mb-2 px-1" style={{ color: CND.inkSoft }}>{title}</h3>
      <div className="rounded-2xl px-4" style={{ backgroundColor: CND.surface }}>
        {children}
      </div>
    </div>
  );
}

export function Account() {
  return (
    <AppScreen nav={<BottomNav active="account" />} bg={CND.cream}>
      <div className="px-4 pt-12 pb-6">
        <h1 className="text-2xl mb-6 cnd-display" style={{ color: CND.ink }}>Account</h1>
        
        {/* Profile Header */}
        <div className="flex items-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-semibold cnd-display" style={{ backgroundColor: CND.red, color: CND.surface }}>
            JL
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold" style={{ color: CND.ink }}>Jordan Lee</h2>
            <p className="text-sm mt-0.5" style={{ color: CND.inkSoft }}>Member since 2024</p>
          </div>
          <Chip tone="gold">240 pts</Chip>
        </div>

        {/* Upsell Card */}
        <div className="rounded-2xl p-4 mb-8 flex items-center justify-between shadow-sm" style={{ backgroundColor: CND.blue, color: CND.surface }}>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full" style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
              <ChefHat size={20} color={CND.surface} />
            </div>
            <div>
              <div className="font-semibold text-[15px]">Become a home chef</div>
              <div className="text-sm opacity-90">Cook for your neighborhood</div>
            </div>
          </div>
          <ChevronRight size={20} color={CND.surface} />
        </div>

        {/* Settings Groups */}
        <SettingsGroup title="Preferences">
          <SettingRow icon={MapPin} label="Addresses" />
          <SettingRow icon={CreditCard} label="Payment methods" />
          <SettingRow icon={Apple} label="Dietary preferences & allergies" />
          <SettingRow icon={Bell} label="Notifications" right={<Switch checked={true} />} />
        </SettingsGroup>

        <SettingsGroup title="Activity">
          <SettingRow icon={Clock} label="Order history" />
          <SettingRow icon={Award} label="Rewards" />
          <SettingRow icon={Users} label="Community Table activity" />
        </SettingsGroup>

        <SettingsGroup title="General">
          <SettingRow icon={Share} label="Invite friends" />
          <SettingRow icon={HelpCircle} label="Help & support" />
          <SettingRow icon={Info} label="About" />
        </SettingsGroup>

        <div className="rounded-2xl px-4 mb-8" style={{ backgroundColor: CND.surface }}>
          <SettingRow icon={LogOut} label="Sign out" destructive={true} right={<div/>} />
        </div>
      </div>
    </AppScreen>
  );
}
