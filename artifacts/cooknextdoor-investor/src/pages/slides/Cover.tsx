const base = import.meta.env.BASE_URL;
export default function Cover() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <img src={`${base}images/meal-biryani.png`} crossOrigin="anonymous" alt="Biryani, illustrative dish" className="absolute right-0 top-0 h-full w-[46vw] object-cover" />
      <div className="absolute left-[6vw] top-[8vh] bottom-[8vh] w-[44vw] flex flex-col justify-between">
        <img src={`${base}brand-logo.png`} crossOrigin="anonymous" alt="Cook Next Door logo" className="h-[7vh] w-auto self-start object-contain" />
        <div>
          <h1 className="font-display text-[6.4vw] leading-[1.0] text-primary" style={{textWrap:"balance"}}>Home cooking, one street away.</h1>
          <p className="mt-[4vh] text-[2.2vw] leading-snug text-muted max-w-[38vw]">A marketplace connecting neighbourhood home chefs with people who want everyday, trusted meals.</p>
        </div>
        <div className="flex items-center gap-[1.6vw] text-[1.5vw] font-semibold text-primary"><span className="h-[0.3vh] w-[4vw] bg-accent" /><span>Investor presentation · Mumbai pilot proposal</span></div>
      </div>
    </div>
  );
}
