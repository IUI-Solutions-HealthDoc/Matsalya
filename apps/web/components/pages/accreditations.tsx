import { Award, ShieldCheck } from "lucide-react";
import type { Accreditation } from "@/components/settings/types";

interface AccreditationsProps {
  artRegistrationNo: string;
  accreditations: Accreditation[] | null;
}

/** ART registration and accreditations from site settings (spec §10: visible where required). */
export function Accreditations({ artRegistrationNo, accreditations }: AccreditationsProps) {
  const items = (accreditations ?? []).filter((a) => a.name?.trim());

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <li className="flex min-w-0 items-start gap-3 rounded-2xl border border-line bg-white p-5">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-rose" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">ART Registration</p>
          <p className="mt-1 break-words text-xs text-mutedInk">{artRegistrationNo}</p>
        </div>
      </li>
      {items.map((item) => (
        <li
          key={`${item.name}-${item.number}`}
          className="flex min-w-0 items-start gap-3 rounded-2xl border border-line bg-white p-5"
        >
          <Award className="mt-0.5 h-5 w-5 shrink-0 text-rose" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{item.name}</p>
            {item.number && (
              <p className="mt-1 break-words text-xs text-mutedInk">{item.number}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
