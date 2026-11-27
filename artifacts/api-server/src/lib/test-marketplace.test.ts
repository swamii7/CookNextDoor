import { describe,it,expect } from "vitest";
import { DEFAULT_KITCHEN,indiaDay,slotTimes,kitchenOpen,validSettings,canTransition,withinServiceArea,roundMoney } from "./test-marketplace";
describe("test marketplace rules",()=>{
  it("uses India service dates and future opening slots",()=>{
    expect(indiaDay(new Date("2026-10-27T20:00:00Z"))).toBe("2026-10-28");
    const now=new Date("2026-10-27T03:35:00Z");
    const slots=slotTimes(DEFAULT_KITCHEN,now);
    expect(slots[0]).toBe("2026-10-27T04:30:00.000Z"); // 10:00 IST after 09:35 lead cutoff
    expect(slots.every(s=>Date.parse(s)>=now.getTime()+1800000)).toBe(true);
    expect(slotTimes({...DEFAULT_KITCHEN,paused:true},now)).toEqual([]);
  });
  it("enforces holidays weekdays hours and valid settings",()=>{
    expect(kitchenOpen({...DEFAULT_KITCHEN,holidays:["2026-10-27"]},new Date("2026-10-27T06:00Z"))).toContain("holiday");
    expect(slotTimes({...DEFAULT_KITCHEN,openDays:[]},new Date())).toEqual([]);
    for(const change of [{opensAt:"21:00",closesAt:"09:00"},{slotMinutes:5},{slotCapacity:0},{dailyLimit:0},{holidays:["2026-02-30"]},{openDays:[1,1]}]){
      expect(validSettings({...DEFAULT_KITCHEN,...change})).toBe(false);
    }
    expect(validSettings(DEFAULT_KITCHEN)).toBe(true);
  });
  it("respects longer preparation estimates and excludes closing time",()=>{
    const now=new Date("2026-10-27T03:35:00Z");
    expect(slotTimes(DEFAULT_KITCHEN,now,90)[0]).toBe("2026-10-27T05:30:00.000Z");
    expect(slotTimes(DEFAULT_KITCHEN,now,5)).toEqual(slotTimes(DEFAULT_KITCHEN,now));
    expect(slotTimes({...DEFAULT_KITCHEN,opensAt:"09:00",closesAt:"10:00"},now,90)
      .every(at=>indiaDay(new Date(at))!=="2026-10-27")).toBe(true);
  });
  it("permits only forward role-specific transitions",()=>{
    expect(canTransition("new","accepted",true)).toBe(true);
    expect(canTransition("new","completed",true)).toBe(false);
    expect(canTransition("new","accepted",false)).toBe(false);
    expect(canTransition("accepted","cancelled",false)).toBe(true);
    expect(canTransition("cooking","cancelled",false)).toBe(false);
    for(const end of ["completed","declined","cancelled"]) expect(canTransition(end,"new",true)).toBe(false);
  });
  it("validates serviceability and monetary rounding",()=>{
    expect(withinServiceArea(19.076,72.8777,19.08,72.88)).toBe(true);
    expect(withinServiceArea(28.61,77.2,19.08,72.88)).toBe(false);
    expect(withinServiceArea(19,72,null,null)).toBe(false);
    expect(roundMoney(99.99*3+2)).toBe(301.97);
  });
});
