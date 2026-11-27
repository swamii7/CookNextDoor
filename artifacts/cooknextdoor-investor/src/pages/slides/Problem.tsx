const base = import.meta.env.BASE_URL;
export default function Problem() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute top-[7vh] left-[6vw] right-[6vw] flex items-baseline gap-[1.6vw]"><span className="font-body font-extrabold text-[1.5vw] tracking-[0.12em] text-accent">01</span><h1 className="font-display text-[3.6vw] leading-[1.08] text-primary" style={{textWrap:"balance"}}>Problem hypotheses</h1></div>
      <div className="absolute left-[6vw] right-[6vw] top-[26vh] bottom-[16vh] grid grid-cols-12 gap-[2vw]">
        <div className="col-span-5 flex flex-col justify-center border-t-[0.4vh] border-primary pt-[4vh]">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-accent">CUSTOMERS</p>
          <p className="mt-[2vh] font-display text-[2.8vw] leading-tight text-primary">Want home-style daily meals they can trust.</p>
          <p className="mt-[2vh] text-[2vw] text-muted leading-snug">Ingredients, allergens and prep often unclear.</p>
        </div>
        <img src={`${base}images/india-poha.jpg`} crossOrigin="anonymous" alt="Poha, illustrative" className="col-span-2 h-full w-full object-cover rounded-[1vw]" />
        <div className="col-span-5 flex flex-col justify-center border-t-[0.4vh] border-accent pt-[4vh]">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-accent">HOME CHEFS</p>
          <p className="mt-[2vh] font-display text-[2.8vw] leading-tight text-primary">Have skill, but no simple way to sell nearby.</p>
          <p className="mt-[2vh] text-[2vw] text-muted leading-snug">Menus, schedules and orders run on chats today.</p>
        </div>
      </div>
      <p className="absolute left-[6vw] top-[86vh] text-[2vw] text-muted">Hypotheses to validate in the pilot, not research findings.</p>
    </div>
  );
}
