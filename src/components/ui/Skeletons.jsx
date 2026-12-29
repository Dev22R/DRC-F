export function ChatListSkeleton() {
  return (
    <div className="space-y-2 px-1 py-2">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-2xl px-3 py-3">
          <div className="h-12 w-12 shrink-0 rounded-full bg-pink-200/60" />
          <div className="flex-1 space-y-2">
            <div className="flex justify-between">
              <div className="h-3.5 w-28 rounded-full bg-pink-200/70" />
              <div className="h-2.5 w-8 rounded-full bg-pink-100" />
            </div>
            <div className="h-3 w-40 rounded-full bg-pink-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StoriesGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="glass flex animate-pulse flex-col items-center rounded-3xl p-5">
          <div className="mb-3 h-16 w-16 rounded-full bg-pink-200/60" />
          <div className="h-3.5 w-20 rounded-full bg-pink-200/70" />
          <div className="mt-2 h-2.5 w-12 rounded-full bg-pink-100" />
        </div>
      ))}
    </div>
  );
}
