import { getStats } from "@/lib/stats";
import { cn } from "@/lib/utils";

/**
 * The hospital's verified stats from Site Stats, e.g. "1,800+ Families Supported".
 * Drop-in for any server page; shows nothing if there are none or the API is down.
 */
export async function StatsGrid({ className }: { className?: string }) {
  const stats = await getStats().catch(() => []);
  if (stats.length === 0) return null;

  return (
    <dl className={cn("grid grid-cols-2 gap-6 text-center sm:grid-cols-4 sm:text-left", className)}>
      {stats.map((stat) => (
        // Number first on screen; the label is still read with it by screen readers
        <div key={stat.id} className="flex min-w-0 flex-col-reverse">
          <dt className="text-xs text-mutedInk">
            {stat.label}
            {stat.note && <span className="mt-0.5 block text-[11px] text-mutedInk/80">{stat.note}</span>}
          </dt>
          <dd className="font-mono text-3xl font-bold text-rose">{stat.value}</dd>
        </div>
      ))}
    </dl>
  );
}
