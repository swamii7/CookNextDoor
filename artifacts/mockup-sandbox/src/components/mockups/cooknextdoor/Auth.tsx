import React, { useState } from "react";
import { AppScreen, CND, Logo, PrimaryButton, GhostButton } from "./_shared/kit";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

export function Auth() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <AppScreen bg={CND.cream}>
      <div className="flex flex-col min-h-[100dvh] px-6 pt-16 pb-8">
        <div className="flex justify-center mb-10">
          <Logo />
        </div>

        <div className="flex gap-6 mb-8 border-b" style={{ borderColor: CND.line }}>
          <div className="pb-3 border-b-2 font-semibold text-lg" style={{ borderColor: CND.red, color: CND.ink }}>
            Sign in
          </div>
          <div className="pb-3 font-semibold text-lg" style={{ color: CND.inkSoft }}>
            Create account
          </div>
        </div>

        <div className="flex-1">
          <div className="mb-4">
            <label className="block text-sm font-medium mb-1.5" style={{ color: CND.ink }}>Email</label>
            <Input 
              type="email" 
              placeholder="you@example.com" 
              className="h-12 rounded-xl border"
              style={{ backgroundColor: CND.surface, borderColor: CND.line }}
            />
          </div>

          <div className="mb-2">
            <label className="block text-sm font-medium mb-1.5" style={{ color: CND.ink }}>Password</label>
            <div className="relative">
              <Input 
                type={showPassword ? "text" : "password"} 
                placeholder="••••••••" 
                className="h-12 rounded-xl border pr-10"
                style={{ backgroundColor: CND.surface, borderColor: CND.line }}
              />
              <button 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: CND.inkSoft }}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <div className="flex justify-end mb-8">
            <button className="text-sm font-medium" style={{ color: CND.blue }}>Forgot password?</button>
          </div>

          <PrimaryButton className="w-full h-12 text-base rounded-xl mb-8">
            Continue
          </PrimaryButton>

          <div className="relative mb-8 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t" style={{ borderColor: CND.line }}></div>
            </div>
            <span className="relative px-4 text-sm bg-transparent" style={{ color: CND.inkSoft, backgroundColor: CND.cream }}>
              or continue with
            </span>
          </div>

          <div className="space-y-3">
            <GhostButton className="w-full h-12 text-base rounded-xl font-semibold">
              Continue with Apple
            </GhostButton>
            <GhostButton className="w-full h-12 text-base rounded-xl font-semibold">
              Continue with Google
            </GhostButton>
          </div>
        </div>

        <div className="text-center mt-8">
          <p className="text-xs" style={{ color: CND.inkSoft }}>
            By continuing, you agree to our Terms of Service and Privacy Policy.
          </p>
        </div>
      </div>
    </AppScreen>
  );
}
