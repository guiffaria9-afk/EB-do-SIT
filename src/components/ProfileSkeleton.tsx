export function ProfileSkeleton() {
  return (
    <div
      className="max-w-lg mx-auto rounded-2xl border border-[#C9A227]/35 overflow-hidden"
      aria-busy="true"
      aria-label="Carregando integrante"
    >
      <div className="px-6 py-8 sm:px-8 sm:py-10 bg-gradient-to-b from-[#162318] to-[#1D3020] flex flex-col items-center">
        <div className="h-32 w-32 sm:h-36 sm:w-36 rounded-full bg-white/10 ring-2 ring-[#C9A227]/35 animate-pulse" />
        <div className="mt-5 h-6 w-44 rounded bg-white/15 animate-pulse" />
        <div className="mt-2 h-4 w-56 rounded bg-white/10 animate-pulse" />
        <div className="mt-6 h-[52px] w-full max-w-xs rounded-xl bg-[#C9A227]/35 animate-pulse" />
      </div>
    </div>
  );
}
