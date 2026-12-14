/** Loading placeholders shaped like the pages they stand in for. */
const Bone = ({ className = "" }: { className?: string }) => <div aria-hidden="true" className={`bg-muted animate-pulse rounded-md ${className}`} />;

function Loading({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <div role="status" aria-label={label} aria-busy="true" className={className} data-testid="skeleton">{children}<span className="sr-only">{label}</span></div>;
}

export function OrderCardSkeleton() {
  return (
    <div className="bg-card p-4 rounded-2xl border border-border">
      <div className="flex items-center gap-3 border-b border-border pb-3 mb-3">
        <Bone className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2"><Bone className="h-4 w-2/3" /><Bone className="h-3 w-1/3" /></div>
        <Bone className="h-6 w-20 rounded-full" />
      </div>
      <Bone className="h-3 w-4/5 mb-2" />
      <div className="flex justify-between mt-3"><Bone className="h-4 w-16" /><Bone className="h-8 w-24 rounded-full" /></div>
    </div>
  );
}

export function OrderListSkeleton({ count = 2 }: { count?: number }) {
  return <Loading label="Loading orders" className="grid gap-4 md:grid-cols-2">{Array.from({ length: count }, (_, i) => <OrderCardSkeleton key={i} />)}</Loading>;
}

export function OrderDetailSkeleton() {
  return (
    <Loading label="Loading order" className="space-y-5">
      <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <Bone className="h-3 w-24" /><Bone className="h-7 w-2/3" /><Bone className="h-4 w-1/2" />
        <div className="flex gap-2 pt-1"><Bone className="h-9 w-28 rounded-full" /><Bone className="h-9 w-28 rounded-full" /></div>
      </div>
      <div className="grid md:grid-cols-[minmax(0,1fr)_320px] gap-5">
        <div className="bg-card border border-border rounded-2xl p-5 space-y-5">
          <Bone className="h-5 w-32" />
          {[0, 1, 2, 3, 4].map(i => <div key={i} className="flex items-center gap-3"><Bone className="h-7 w-7 rounded-full" /><div className="flex-1 space-y-1.5"><Bone className="h-4 w-1/3" /><Bone className="h-3 w-1/4" /></div></div>)}
        </div>
        <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
          <Bone className="h-5 w-20" />
          {[0, 1].map(i => <div key={i} className="flex items-center gap-3"><Bone className="h-10 w-10 rounded-lg" /><Bone className="h-4 flex-1" /><Bone className="h-4 w-12" /></div>)}
          <Bone className="h-4 w-full mt-2" />
        </div>
      </div>
    </Loading>
  );
}

export function KitchenSkeleton() {
  return (
    <Loading label="Loading kitchen" className="pb-24">
      <Bone className="aspect-[21/9] md:aspect-[24/7] w-full rounded-none md:rounded-3xl md:mt-6" />
      <div className="p-5 md:px-10 -mt-8 md:-mt-12 relative bg-background rounded-t-3xl md:mx-6 space-y-4">
        <div className="flex justify-between items-end"><Bone className="h-20 w-20 rounded-full border-4 border-background" /><Bone className="h-4 w-24" /></div>
        <Bone className="h-8 w-2/3" /><Bone className="h-4 w-1/2" />
        <div className="flex gap-4"><Bone className="h-4 w-20" /><Bone className="h-4 w-20" /><Bone className="h-4 w-20" /></div>
        <div className="grid gap-4 sm:grid-cols-2 pt-2">
          {[0, 1, 2, 3].map(i => <div key={i} className="flex gap-3 rounded-2xl border border-border p-3"><Bone className="h-20 w-20 rounded-xl" /><div className="flex-1 space-y-2"><Bone className="h-4 w-3/4" /><Bone className="h-3 w-1/2" /><Bone className="h-4 w-16" /></div></div>)}
        </div>
      </div>
    </Loading>
  );
}

export function DishSkeleton() {
  return (
    <Loading label="Loading dish" className="md:grid md:grid-cols-2 md:gap-10 md:pt-8 md:px-4">
      <Bone className="aspect-square md:aspect-[4/3] w-full rounded-none md:rounded-3xl" />
      <div className="p-5 md:p-0 space-y-4">
        <Bone className="h-3 w-24" /><Bone className="h-9 w-3/4" /><Bone className="h-6 w-20" />
        <div className="space-y-2"><Bone className="h-4 w-full" /><Bone className="h-4 w-5/6" /><Bone className="h-4 w-2/3" /></div>
        <div className="flex gap-2"><Bone className="h-6 w-16 rounded-full" /><Bone className="h-6 w-20 rounded-full" /></div>
        <div className="flex items-center gap-3 rounded-2xl border border-border p-3"><Bone className="h-10 w-10 rounded-full" /><div className="flex-1 space-y-2"><Bone className="h-4 w-1/2" /><Bone className="h-3 w-1/3" /></div></div>
        <Bone className="h-12 w-full rounded-xl" />
      </div>
    </Loading>
  );
}
