import { Calendar, Sparkles } from 'lucide-react';
import { getCategoryTheme } from '../utils/categoryTheme';

export function CategoryThumbnail({ category }: { category: string }) {
  const { bannerBg, Icon } = getCategoryTheme(category);
  return (
    <div
      className={`relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl ${bannerBg} text-white/90 shadow-inner`}
      aria-hidden="true"
    >
      <div className="absolute -right-3 -top-3 h-12 w-12 rounded-full bg-white/10" />
      <div className="absolute -bottom-3 -left-3 h-10 w-10 rounded-full bg-white/10" />
      <Icon className="relative h-6 w-6" />
    </div>
  );
}

export function SmallEventThumbnail({ category }: { category: string }) {
  const { bannerBg, Icon } = getCategoryTheme(category);
  return (
    <div
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg ${bannerBg} text-white`}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </div>
  );
}

export function AuthTicketIllustration() {
  return (
    <div className="relative flex items-center justify-center py-6" aria-hidden="true">
      <div className="absolute h-40 w-40 rounded-full bg-violet-200/60 blur-2xl" />
      <div className="relative flex h-36 w-52 -rotate-6 flex-col justify-between rounded-2xl bg-gradient-to-br from-violet-600 to-purple-700 p-5 text-white shadow-xl shadow-violet-300/60">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-violet-200">
            Eventora Pass
          </span>
          <Sparkles className="h-4 w-4 text-violet-200" />
        </div>
        <div className="space-y-1.5 border-t border-dashed border-violet-300/40 pt-3">
          <div className="h-2.5 w-28 rounded-full bg-white/80" />
          <div className="h-2 w-20 rounded-full bg-violet-200/60" />
        </div>
      </div>
    </div>
  );
}

export function AuthCalendarIllustration() {
  return (
    <div className="relative flex items-center justify-center py-6" aria-hidden="true">
      <div className="absolute h-40 w-40 rounded-full bg-violet-200/60 blur-2xl" />
      <div className="relative flex h-36 w-44 flex-col justify-between rounded-2xl border border-violet-100 bg-white p-4 shadow-xl shadow-violet-200/70">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <Calendar className="h-5 w-5 text-violet-600" />
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
            VIP Access
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5 py-2">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className={`h-3.5 rounded ${idx === 5 ? 'bg-violet-600' : 'bg-slate-100'}`}
            />
          ))}
        </div>
        <div className="h-2 w-24 rounded-full bg-violet-100" />
      </div>
    </div>
  );
}
