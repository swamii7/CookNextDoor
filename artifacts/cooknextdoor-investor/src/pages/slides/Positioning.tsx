const base = import.meta.env.BASE_URL;
export default function Positioning() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-primary font-body text-ivory">
      <img src={`${base}images/india-idli-sambar.jpg`} crossOrigin="anonymous" alt="Idli sambar, illustrative" className="absolute right-[6vw] top-[12vh] h-[76vh] w-[30vw] object-cover rounded-[1.2vw]" />
      <div className="absolute left-[6vw] top-[12vh] w-[52vw]">
        <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">04 · POSITIONING</p>
        <h1 className="mt-[4vh] font-display text-[5.4vw] leading-[1.04]" style={{textWrap:"balance"}}>Compete on homemade trust, not discounts.</h1>
        <div className="mt-[6vh] grid grid-cols-2 gap-[2.4vw] text-[2vw] leading-snug">
          <p><span className="font-extrabold text-sand">Neighbourhood chefs.</span> Real home kitchens, close by.</p>
          <p><span className="font-extrabold text-sand">Transparent menus.</span> Allergens and prep shown upfront.</p>
        </div>
      </div>
    </div>
  );
}
