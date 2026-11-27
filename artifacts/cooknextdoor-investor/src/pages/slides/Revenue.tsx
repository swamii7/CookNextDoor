export default function Revenue() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute top-[7vh] left-[6vw] right-[6vw] flex items-baseline gap-[1.6vw]"><span className="font-body font-extrabold text-[1.5vw] tracking-[0.12em] text-accent">06</span><h1 className="font-display text-[3.6vw] leading-[1.08] text-primary" style={{textWrap:"balance"}}>Proposed business model</h1></div>
      <div className="absolute left-[6vw] right-[6vw] top-[25vh] bottom-[8vh] grid grid-cols-12 gap-[2vw]">
        <div className="col-span-5 flex flex-col">
          <p className="font-display text-[9vw] leading-none text-accent">0%</p>
          <p className="mt-[2vh] text-[2.1vw] leading-snug">Today: no new platform fee, no chef commission.</p>
          <p className="mt-[4vh] text-[1.5vw] font-extrabold tracking-[0.12em] text-muted">REVENUE TESTS · NOT LIVE</p>
          <p className="mt-[1.4vh] text-[2vw] leading-relaxed">Convenience fees · optional chef tools · labelled promotions · later, recurring meals</p>
        </div>
        <div className="col-span-7 bg-olive-deep text-ivory rounded-[1.2vw] p-[3vw] flex flex-col justify-center">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">CONTRIBUTION · PER ORDER OR PERIOD</p>
          <p className="mt-[2.4vh] font-display text-[2.4vw] leading-snug">Platform revenue − payment processing − fulfilment subsidies − support − refunds − incentives (if any)</p>
          <p className="mt-[3vh] text-[2vw] leading-snug">Tool or subscription revenue allocated, not counted per order.</p>
          <p className="mt-[1.6vh] text-[2vw] leading-snug text-sand">GMV is food value ordered — not revenue.</p>
        </div>
      </div>
    </div>
  );
}
