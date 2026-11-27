export default function Metrics() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute top-[7vh] left-[6vw] right-[6vw] flex items-baseline gap-[1.6vw]"><span className="font-body font-extrabold text-[1.5vw] tracking-[0.12em] text-accent">07</span><h1 className="font-display text-[3.6vw] leading-[1.08] text-primary" style={{textWrap:"balance"}}>Expansion gates</h1></div>
      <div className="absolute left-[6vw] right-[6vw] top-[26vh] bottom-[8vh] flex flex-col justify-center">
        <div className="grid grid-cols-12 gap-[2vw] border-t border-primary/30 py-[2.2vh] items-baseline"><span className="col-span-1 font-display text-[3vw] text-accent">1</span><span className="col-span-4 font-display text-[2.4vw] text-primary">Repeat demand</span><span className="col-span-7 text-[2vw]">Customers reorder from the same chefs.</span></div>
        <div className="grid grid-cols-12 gap-[2vw] border-t border-primary/30 py-[2.2vh] items-baseline"><span className="col-span-1 font-display text-[3vw] text-accent">2</span><span className="col-span-4 font-display text-[2.4vw] text-primary">Chef retention</span><span className="col-span-7 text-[2vw]">Chefs keep publishing menus and schedules.</span></div>
        <div className="grid grid-cols-12 gap-[2vw] border-t border-primary/30 py-[2.2vh] items-baseline"><span className="col-span-1 font-display text-[3vw] text-accent">3</span><span className="col-span-4 font-display text-[2.4vw] text-primary">Food trust</span><span className="col-span-7 text-[2vw]">Quality and safety issues stay rare and resolved.</span></div>
        <div className="grid grid-cols-12 gap-[2vw] border-t border-b border-primary/30 py-[2.2vh] items-baseline"><span className="col-span-1 font-display text-[3vw] text-accent">4</span><span className="col-span-4 font-display text-[2.4vw] text-primary">Positive contribution</span><span className="col-span-7 text-[2vw]">Per-order economics hold before scaling.</span></div>
        <p className="mt-[2.4vh] text-[2vw] text-muted">Thresholds set before launch; expand only when gates are met.</p>
      </div>
    </div>
  );
}
