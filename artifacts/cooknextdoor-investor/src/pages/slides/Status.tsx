export default function Status() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute top-[7vh] left-[6vw] right-[6vw] flex items-baseline gap-[1.6vw]"><span className="font-body font-extrabold text-[1.5vw] tracking-[0.12em] text-accent">03</span><h1 className="font-display text-[3.6vw] leading-[1.08] text-primary" style={{textWrap:"balance"}}>Product readiness</h1></div>
      <div className="absolute left-[6vw] right-[6vw] top-[26vh] bottom-[10vh] grid grid-cols-12 gap-[2vw]">
        <div className="col-span-7 pr-[2vw]">
          <p className="font-display text-[2.8vw] text-primary">Built and testable</p>
          <div className="mt-[2.4vh] border-t border-primary/30 py-[1.8vh] text-[2vw]">Website, Android and iPhone apps</div>
          <div className="border-t border-primary/30 py-[1.8vh] text-[2vw]">Test checkout and discovery</div>
          <div className="border-t border-primary/30 py-[1.8vh] text-[2vw]">Menu photos, allergens, prep details</div>
          <div className="border-t border-b border-primary/30 py-[1.8vh] text-[2vw]">Chef schedules and analytics</div>
        </div>
        <div className="col-span-5 bg-sand rounded-[1.2vw] p-[2.4vw] flex flex-col">
          <p className="font-display text-[2.8vw] text-accent">Pending</p>
          <p className="mt-[2.4vh] text-[2vw] leading-snug">Live ordering, payments and payouts — disabled</p>
          <p className="mt-[1.8vh] text-[2vw] leading-snug">SMS provider integration</p>
          <p className="mt-[1.8vh] text-[2vw] leading-snug">Signed-in native app verification</p>
          <p className="mt-auto pt-[2vh] text-[2vw] font-semibold text-primary">No verified revenue or traction yet.</p>
        </div>
      </div>
    </div>
  );
}
