export function ProfileSkeleton() {
  return (
    <div
      className="rounded-2xl border border-[#D5DBC9] bg-white overflow-hidden"
      aria-busy="true"
      aria-label="Carregando patentes do integrante"
    >
      <div className="px-6 py-5 sm:px-8 border-b border-[#DCE1D4] bg-[#F7F9F5] flex items-center gap-3.5">
        <div className="h-12 w-12 rounded-full bg-[#E1E6DC] animate-pulse shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-5 w-44 rounded bg-[#DCE1D4] animate-pulse" />
          <div className="h-3.5 w-32 rounded bg-[#E7ECE2] animate-pulse" />
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-5">
        <div className="h-5 w-64 rounded bg-[#E7ECE2] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
            <div key={idx} className="h-[72px] rounded-xl bg-[#F2F4EF] animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
