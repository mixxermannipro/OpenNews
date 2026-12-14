export function HomeSkeleton({ showHero }: { showHero: boolean }) {
  return (
    <div className="space-y-5" aria-hidden="true">
      {showHero && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="settings-group article-card overflow-hidden lg:col-span-7">
            <div className="image-shimmer aspect-[16/10] w-full" />
            <div className="space-y-3 p-4 sm:p-6">
              <div className="image-shimmer h-3 w-20 rounded-full" />
              <div className="image-shimmer h-7 w-11/12 rounded-lg" />
              <div className="image-shimmer h-7 w-3/4 rounded-lg" />
              <div className="image-shimmer h-4 w-full rounded-md" />
              <div className="pt-2 flex items-center justify-between">
                <div className="image-shimmer h-3.5 w-36 rounded-full" />
                <div className="flex gap-2">
                  <div className="image-shimmer h-8 w-8 rounded-full" />
                  <div className="image-shimmer h-8 w-8 rounded-full" />
                </div>
              </div>
            </div>
          </div>
          <div className="settings-group overflow-hidden divide-y divide-[var(--line)] lg:col-span-5">
            {[0, 1, 2, 3].map(index => (
              <div key={index} className="flex items-start gap-3 p-4">
                <div className="image-shimmer h-4 w-5 shrink-0 rounded" />
                <div className="flex-1 space-y-2">
                  <div className="image-shimmer h-3 w-16 rounded-full" />
                  <div className="image-shimmer h-4 w-full rounded-md" />
                  <div className="image-shimmer h-3 w-28 rounded-full" />
                </div>
                <div className="image-shimmer h-[62px] w-[78px] shrink-0 rounded-[10px]" />
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-3.5 md:grid-cols-2">
        {[0, 1, 2, 3].map(index => (
          <div key={index} className="settings-group article-card p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="image-shimmer h-[78px] w-[78px] sm:h-[86px] sm:w-[114px] shrink-0 rounded-[14px]" />
              <div className="flex-1 space-y-2 pt-0.5">
                <div className="image-shimmer h-3 w-16 rounded-full" />
                <div className="image-shimmer h-4 w-full rounded-md" />
                <div className="image-shimmer h-4 w-5/6 rounded-md" />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="image-shimmer h-3 w-32 rounded-full" />
              <div className="flex gap-2">
                <div className="image-shimmer h-7 w-7 rounded-full" />
                <div className="image-shimmer h-7 w-7 rounded-full" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
