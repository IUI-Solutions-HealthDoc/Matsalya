import type { Accreditation } from "@/components/settings/types";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

interface AboutVerifyProps {
  artRegistrationNo: string;
  accreditations: Accreditation[] | null;
}

/**
 * "Care you can verify": one card with the registration details from Site Settings as mono figures
 * (like the homepage numbers), so visitors can check them for themselves.
 */
export function AboutVerify({ artRegistrationNo, accreditations }: AboutVerifyProps) {
  const items = [
    { name: "ART registration", number: artRegistrationNo },
    ...(accreditations ?? []).filter((a) => a.name?.trim()),
  ];

  return (
    <Section spacing="md" className="pt-0 sm:pt-0">
      <div className="flex flex-col gap-6 rounded-2xl border border-line bg-white p-6 shadow-xs lg:flex-row lg:items-center lg:gap-10 lg:px-8">
        <div className="shrink-0">
          <span className="eyebrow mb-1.5 block">Registered &amp; accredited</span>
          <h2 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Care you can verify</h2>
        </div>
        <ul className="grid min-w-0 flex-1 grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-0">
          {items.map((item, i) => (
            <li
              key={`${item.name}-${item.number}`}
              // Lines between figures; on desktop the first also gets one, beside the heading
              className="min-w-0 border-line sm:border-l sm:px-5 sm:first:border-l-0 sm:first:pl-0 lg:first:border-l lg:first:pl-5"
            >
              <strong
                className={cn(
                  "block break-words font-mono text-lg font-semibold",
                  i % 2 ? "text-sky-ink" : "text-rose"
                )}
              >
                {item.number || "—"}
              </strong>
              <span className="text-xs text-mutedInk">{item.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
