const base = import.meta.env.BASE_URL;
export default function Funding() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-primary font-body text-ivory">
      <img src={`${base}images/india-dhokla.jpg`} crossOrigin="anonymous" alt="Dhokla, illustrative" className="absolute right-0 top-0 h-full w-[36vw] object-cover" />
      <div className="absolute left-[6vw] top-[8vh] bottom-[8vh] w-[50vw] flex flex-col justify-center">
        <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">08 · INVITATION</p>
        <h1 className="mt-[2vh] font-display text-[4.8vw] leading-[1.04]" style={{textWrap:"balance"}}>Help us prove the neighbourhood model.</h1>
        <p className="mt-[4vh] text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">FUNDING PRIORITIES</p>
        <p className="mt-[1.6vh] text-[2.1vw] leading-snug">Activate payments, payouts and SMS sign-in</p>
        <p className="mt-[1.2vh] text-[2.1vw] leading-snug">Chef onboarding and food-safety checks</p>
        <p className="mt-[1.2vh] text-[2.1vw] leading-snug">Run and measure the Mumbai pilot</p>
        <img src={`${base}brand-logo.png`} crossOrigin="anonymous" alt="Cook Next Door logo" className="mt-[5vh] h-[6vh] w-auto self-start object-contain bg-ivory rounded-[0.6vw] px-[1vw] py-[0.6vh]" />
      </div>
    </div>
  );
}
