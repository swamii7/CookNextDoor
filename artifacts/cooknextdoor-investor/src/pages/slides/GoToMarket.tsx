const base = import.meta.env.BASE_URL;
export default function GoToMarket() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <img src={`${base}images/india-pav-bhaji.jpg`} crossOrigin="anonymous" alt="Pav bhaji, illustrative" className="absolute left-0 top-0 h-full w-[40vw] object-cover" />
      <div className="absolute left-[46vw] right-[6vw] top-[8vh] bottom-[8vh] flex flex-col justify-center">
        <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-accent">05 · PILOT</p>
        <h1 className="mt-[2vh] font-display text-[4.4vw] leading-[1.05] text-primary" style={{textWrap:"balance"}}>One Mumbai neighbourhood first.</h1>
        <p className="mt-[4vh] text-[2.2vw] leading-snug">Recruit a small, vetted chef group. Learn what drives repeat orders before widening the radius.</p>
        <div className="mt-[5vh] bg-sand rounded-[1.2vw] p-[2vw]">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-primary">KEPT SEPARATE</p>
          <p className="mt-[1vh] text-[2vw] leading-snug">Community free-food sharing stays outside commercial orders.</p>
        </div>
      </div>
    </div>
  );
}
