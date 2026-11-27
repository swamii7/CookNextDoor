export default function Product() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute top-[7vh] left-[6vw] right-[6vw] flex items-baseline gap-[1.6vw]"><span className="font-body font-extrabold text-[1.5vw] tracking-[0.12em] text-accent">02</span><h1 className="font-display text-[3.6vw] leading-[1.08] text-primary" style={{textWrap:"balance"}}>Connected customer–chef solution</h1></div>
      <div className="absolute left-[6vw] right-[6vw] top-[28vh] bottom-[16vh] grid grid-cols-12 gap-[2vw] items-stretch">
        <div className="col-span-4 bg-ivory rounded-[1.2vw] p-[2.4vw] flex flex-col justify-center">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-muted">CUSTOMER</p>
          <p className="mt-[2vh] font-display text-[2.8vw] text-primary leading-tight">Discover</p>
          <p className="mt-[1.6vh] text-[2vw] leading-snug">Nearby chefs, menu photos, allergens, prep details.</p>
        </div>
        <div className="col-span-4 bg-primary rounded-[1.2vw] p-[2.4vw] flex flex-col justify-center text-ivory">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">MARKETPLACE</p>
          <p className="mt-[2vh] font-display text-[2.8vw] leading-tight">Order</p>
          <p className="mt-[1.6vh] text-[2vw] leading-snug">Checkout tied to each chef's schedule and capacity.</p>
        </div>
        <div className="col-span-4 bg-accent rounded-[1.2vw] p-[2.4vw] flex flex-col justify-center text-ivory">
          <p className="text-[1.5vw] font-extrabold tracking-[0.12em] text-sand">CHEF</p>
          <p className="mt-[2vh] font-display text-[2.8vw] leading-tight">Run the kitchen</p>
          <p className="mt-[1.6vh] text-[2vw] leading-snug">Menus, schedules and analytics in one dashboard.</p>
        </div>
      </div>
      <p className="absolute left-[6vw] top-[87vh] text-[2vw] text-muted">Website, Android and iPhone implementations.</p>
    </div>
  );
}
