import type { KitchenConfig, TestItem } from "@workspace/db";

export const DEFAULT_KITCHEN: KitchenConfig = {
  paused: false, openDays: [0,1,2,3,4,5,6], opensAt: "09:00", closesAt: "21:00",
  holidays: [], slotMinutes: 30, slotCapacity: 20, dailyLimit: 100,
};
export const TERMINAL = new Set(["completed", "cancelled", "declined"]);
export const counted = (status: string) => !["cancelled", "declined"].includes(status);
export const indiaDay = (at: Date) => new Date(at.getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const minute = (v: string) => Number(v.slice(0,2)) * 60 + Number(v.slice(3));
export function validSettings(s: KitchenConfig) {
  return typeof s.paused === "boolean" && s.openDays.length <= 7 &&
    s.openDays.every(d => Number.isInteger(d) && d >= 0 && d <= 6) &&
    new Set(s.openDays).size === s.openDays.length &&
    [s.opensAt, s.closesAt].every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    minute(s.closesAt) > minute(s.opensAt) &&
    [15,30,60].includes(s.slotMinutes) &&
    Number.isInteger(s.slotCapacity) && s.slotCapacity >= 1 && s.slotCapacity <= 500 &&
    Number.isInteger(s.dailyLimit) && s.dailyLimit >= 1 && s.dailyLimit <= 5000 &&
    s.holidays.length <= 100 && s.holidays.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d);
}
export function kitchenOpen(s: KitchenConfig, at = new Date()) {
  const local = new Date(at.getTime() + 330 * 60_000);
  if (s.paused) return "Kitchen is paused";
  if (s.holidays.includes(indiaDay(at))) return "Kitchen is closed for a holiday";
  if (!s.openDays.includes(local.getUTCDay())) return "Kitchen is closed today";
  const m = local.getUTCHours()*60 + local.getUTCMinutes();
  if (m < minute(s.opensAt) || m >= minute(s.closesAt)) return "Outside kitchen opening hours";
  return "";
}
export function slotTimes(s: KitchenConfig, now = new Date(), preparationMinutes = 30): string[] {
  if (s.paused) return [];
  const out: string[] = [];
  const first = Date.parse(`${indiaDay(now)}T00:00:00+05:30`);
  for (let d = 0; d < 7; d++) {
    const day = new Date(first + d*86400_000);
    for (let m = minute(s.opensAt); m < minute(s.closesAt); m += s.slotMinutes) {
      const at = new Date(day.getTime() + m*60_000);
      if (at.getTime() >= now.getTime() + Math.max(30, preparationMinutes)*60_000 && !kitchenOpen(s, at)) out.push(at.toISOString());
    }
  }
  return out;
}
export function withinServiceArea(lat: number, lng: number, chefLat: number | null, chefLng: number | null) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180 || chefLat == null || chefLng == null) return false;
  const r = Math.PI / 180, a = Math.sin((chefLat-lat)*r/2)**2 + Math.cos(lat*r)*Math.cos(chefLat*r)*Math.sin((chefLng-lng)*r/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)) <= 15;
}
export function canTransition(from: string, to: string, chef: boolean) {
  if (TERMINAL.has(from)) return false;
  if (from === to) return chef;
  if (!chef) return ["new","accepted"].includes(from) && to === "cancelled";
  const next: Record<string,string[]> = {
    new: ["accepted","declined","cancelled"], accepted: ["cooking","ready","cancelled"],
    cooking: ["ready","cancelled"], ready: ["completed"],
  };
  return next[from]?.includes(to) ?? false;
}
export const portions = (items: TestItem[]) => items.reduce((n,i)=>n+i.quantity,0);
export const roundMoney = (value: number) => Math.round((value + Number.EPSILON)*100)/100;
export class MarketError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
