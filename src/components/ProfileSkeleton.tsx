export function ProfileSkeleton() {
  return (
    <div
      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
      aria-busy="true"
      aria-label="Carregando perfil do Roblox"
    >
      <div className="p-6 sm:p-8 lg:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
          <div className="space-y-3">
            <div className="aspect-square w-full max-w-[260px] mx-auto lg:mx-0 rounded-xl bg-slate-100 animate-pulse" />
            <div className="h-9 w-full max-w-[260px] mx-auto lg:mx-0 rounded-lg bg-slate-100 animate-pulse" />
          </div>

          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-2.5 flex-1">
                <div className="h-9 w-56 rounded-lg bg-slate-200/80 animate-pulse" />
                <div className="h-5 w-36 rounded-md bg-slate-100 animate-pulse" />
                <div className="h-4 w-72 max-w-full rounded-md bg-slate-100 animate-pulse" />
              </div>
              <div className="flex gap-2.5">
                <div className="h-10 w-36 rounded-lg bg-slate-200/70 animate-pulse" />
                <div className="h-10 w-28 rounded-lg bg-slate-100 animate-pulse" />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-b border-slate-200 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="py-5 px-4 first:pl-0 last:pr-0 space-y-2">
                  <div className="h-3.5 w-20 rounded bg-slate-100 animate-pulse" />
                  <div className="h-7 w-24 rounded bg-slate-200/80 animate-pulse" />
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-9 w-28 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
