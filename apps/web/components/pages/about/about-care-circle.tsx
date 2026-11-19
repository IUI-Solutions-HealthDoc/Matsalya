import Image from "next/image";
import { FlaskConical, Heart, MessageCircle, Stethoscope, type LucideIcon } from "lucide-react";
import { Section, SectionHeader } from "@/components/ui/section";
import { cn } from "@/lib/utils";

// Photos in /public/images/about are small copies of the seed photos (credits: apps/api/app/seed_photos/README.md)
const ROLES: { icon: LucideIcon; title: string; detail: string; photo: string; place: string }[] = [
  { icon: Stethoscope, title: "Fertility specialists", detail: "plan your treatment with you", photo: "specialists", place: "md:col-start-1 md:row-start-1" },
  { icon: FlaskConical, title: "Embryologists", detail: "care for your embryos in our own lab", photo: "embryologists", place: "md:col-start-3 md:row-start-1" },
  { icon: Heart, title: "Nurses", detail: "guide you through every visit", photo: "nurses", place: "md:col-start-1 md:row-start-2" },
  { icon: MessageCircle, title: "Counsellors", detail: "support you, and your partner", photo: "counsellors", place: "md:col-start-3 md:row-start-2" },
];

/** "One team, under one roof": the patient in the middle, the four roles around them as photo cards. */
export function AboutCareCircle() {
  return (
    <Section>
      <SectionHeader
        align="center"
        eyebrow="One team, under one roof"
        title={
          <>
            Everyone who looks after <span className="text-rose">you.</span>
          </>
        }
        description="From your first consultation to your pregnancy test, you see the same familiar faces."
      />
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2 md:grid-cols-[1fr_minmax(200px,250px)_1fr] md:gap-x-7">
        {/* "You": a soft photo of a newborn's feet, veiled in white so the words stay clear */}
        <div className="relative mx-auto grid aspect-square w-full max-w-[220px] place-items-center overflow-hidden rounded-full p-5 text-center shadow-[0_0_0_6px_#fff,0_0_0_7px_var(--line),0_24px_50px_-30px_rgb(143_58_98/0.6)] sm:col-span-2 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-1 md:max-w-none">
          <Image src="/images/about/you.jpg" alt="" fill sizes="250px" className="object-cover" />
          <div className="absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/0.86)_0_30%,rgb(255_255_255/0.4)_58%,rgb(252_241_245/0.12)_100%)]" aria-hidden="true" />
          <div className="relative">
            <b className="block text-xl text-ink">You</b>
            <span className="text-sm text-mutedInk">at the centre of every decision</span>
          </div>
        </div>

        {ROLES.map(({ icon: Icon, title, detail, photo, place }, i) => (
          <div
            key={title}
            className={cn(
              "flex min-w-0 items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_14px_30px_-26px_rgb(143_58_98/0.5)] sm:p-5",
              place
            )}
          >
            <span className="relative shrink-0">
              <Image
                src={`/images/about/${photo}.jpg`}
                alt=""
                width={76}
                height={76}
                className="h-[76px] w-[76px] rounded-2xl object-cover"
              />
              {/* The role's icon as a small badge on the photo's corner */}
              <span
                className={cn(
                  "absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-xl ring-4 ring-white",
                  i % 2 ? "bg-sky text-sky-ink" : "bg-blush text-rose"
                )}
                aria-hidden="true"
              >
                <Icon className="h-4 w-4" />
              </span>
            </span>
            <span className="min-w-0">
              <b className="block text-ink">{title}</b>
              <span className="text-sm text-mutedInk">{detail}</span>
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}
