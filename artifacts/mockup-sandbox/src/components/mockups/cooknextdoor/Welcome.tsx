import { CND, IMG, Logo, PrimaryButton } from "./_shared/kit";
import { ShoppingBag, ChefHat, ArrowRight, Star, MapPin } from "lucide-react";

export function Welcome() {
  return (
    <div
      className="cnd-app w-full h-screen flex flex-col overflow-hidden relative"
      style={{ backgroundColor: CND.cream }}
    >
      {/* Hero image */}
      <div className="relative h-[46%] w-full overflow-hidden shrink-0">
        <img src={IMG.kitchen} alt="Home kitchen" className="w-full h-full object-cover" />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(42,36,32,0.28) 0%, rgba(42,36,32,0.05) 40%, rgba(250,243,231,1) 100%)",
          }}
        />
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 pt-4">
          <span className="text-[13px] font-semibold text-white">9:41</span>
          <span className="text-[13px] font-semibold text-white">Neighborhood Table</span>
        </div>
        <div
          className="absolute left-5 bottom-5 flex items-center gap-1.5 rounded-full px-3 py-1.5 backdrop-blur"
          style={{ backgroundColor: "rgba(255,255,255,0.9)" }}
        >
          <MapPin className="w-3.5 h-3.5" style={{ color: CND.red }} strokeWidth={2.6} />
          <span className="text-[12px] font-semibold" style={{ color: CND.ink }}>
            428 home chefs cooking near you
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col px-6 pt-5 pb-8">
        <Logo size="md" />
        <h1
          className="cnd-display mt-6 text-[34px] leading-[1.05] font-semibold"
          style={{ color: CND.ink }}
        >
          Real food from the
          <br />
          <span style={{ color: CND.red }}>cooks next door.</span>
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed" style={{ color: CND.inkSoft }}>
          Fresh, homemade meals from verified neighbors — often 30–40% less than
          restaurant delivery.
        </p>

        <div className="mt-auto flex flex-col gap-3">
          <p className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: CND.inkSoft }}>
            How do you want to start?
          </p>
          <RoleCard
            icon={<ShoppingBag className="w-5 h-5 text-white" strokeWidth={2.3} />}
            title="I'm hungry"
            sub="Browse & order from home chefs"
            accent={CND.red}
          />
          <RoleCard
            icon={<ChefHat className="w-5 h-5 text-white" strokeWidth={2.3} />}
            title="I love to cook"
            sub="Sell your dishes to the neighborhood"
            accent={CND.blue}
          />
          <p className="text-center text-[13px] mt-1" style={{ color: CND.inkSoft }}>
            Already with us?{" "}
            <span className="font-bold" style={{ color: CND.red }}>
              Sign in
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

function RoleCard({
  icon,
  title,
  sub,
  accent,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  accent: string;
}) {
  return (
    <button
      className="w-full flex items-center gap-3.5 rounded-2xl p-3.5 text-left active:scale-[0.99] transition"
      style={{ backgroundColor: CND.surface, border: `1px solid ${CND.line}` }}
    >
      <div
        className="w-11 h-11 rounded-xl grid place-items-center shrink-0"
        style={{ backgroundColor: accent }}
      >
        {icon}
      </div>
      <div className="flex-1">
        <p className="text-[16px] font-bold" style={{ color: CND.ink }}>
          {title}
        </p>
        <p className="text-[12.5px]" style={{ color: CND.inkSoft }}>
          {sub}
        </p>
      </div>
      <ArrowRight className="w-5 h-5" style={{ color: CND.inkSoft }} />
    </button>
  );
}
