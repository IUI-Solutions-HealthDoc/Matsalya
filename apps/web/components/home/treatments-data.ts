export type TreatmentId =
  | "ivf"
  | "icsi"
  | "iui"
  | "evaluation"
  | "second-opinion"
  | "counselling";

export interface TreatmentItem {
  id: TreatmentId;
  number: string;
  title: string;
  description: string;
  whoItsFor: string[];
  theme: "rose" | "sky";
  imageUrl: string;
  href: string;
}

export const TREATMENTS: TreatmentItem[] = [
  {
    id: "ivf",
    number: "01",
    title: "IVF",
    description:
      "Advanced embryology lab culture where egg and sperm meet under ideal benchtop incubator conditions.",
    whoItsFor: [
      "Blocked or damaged fallopian tubes",
      "Ovulation issues & PCOS",
      "Unexplained fertility delays",
      "Couples trying for over 12 months",
    ],
    theme: "rose",
    imageUrl: "/images/about/embryologists.jpg",
    href: "/treatments/ivf",
  },
  {
    id: "icsi",
    number: "02",
    title: "ICSI",
    description:
      "A single healthy sperm is micro-injected directly into each mature egg using high-precision micromanipulators.",
    whoItsFor: [
      "Low sperm count or poor motility",
      "High sperm DNA fragmentation",
      "Previous low fertilization rates",
      "Surgically retrieved sperm (PESA/TESA)",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/3845129/pexels-photo-3845129.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/icsi",
  },
  {
    id: "iui",
    number: "03",
    title: "IUI",
    description:
      "A gentle, non-invasive procedure where concentrated motile sperm is placed directly in the uterus during ovulation.",
    whoItsFor: [
      "Early stage fertility support",
      "Mild male factor difficulties",
      "Cervical factor hostility",
      "Couples seeking a natural first step",
    ],
    theme: "rose",
    imageUrl: "/images/about/you.jpg",
    href: "/treatments/iui",
  },
  {
    id: "evaluation",
    number: "04",
    title: "Fertility Evaluation",
    description:
      "Complete ovarian reserve testing, 3D pelvic ultrasound scans, hormone profiles, and advanced semen analysis.",
    whoItsFor: [
      "Couples planning ahead",
      "Irregular or painful menstrual cycles",
      "Comprehensive baseline diagnosis",
      "Age 35+ looking for clear fertility metrics",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/4021775/pexels-photo-4021775.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/fertility-evaluation",
  },
  {
    id: "second-opinion",
    number: "05",
    title: "Second Opinion",
    description:
      "Thorough clinical review of previous stimulation charts, embryology lab sheets, and recurrent implantation failures.",
    whoItsFor: [
      "One or more failed IVF cycles elsewhere",
      "Recurrent early pregnancy loss",
      "Unexplained poor embryo development",
      "Seeking fresh, ethical clinical protocols",
    ],
    theme: "rose",
    imageUrl: "/images/about/specialists.jpg",
    href: "/second-opinion",
  },
  {
    id: "counselling",
    number: "06",
    title: "Fertility Counselling",
    description:
      "Compassionate, confidential emotional and psychological support guiding couples through every decision.",
    whoItsFor: [
      "Emotional fatigue during treatments",
      "Stress & anxiety reduction",
      "Support before starting a new cycle",
      "Private, judgment-free listening space",
    ],
    theme: "sky",
    imageUrl:
      "https://images.pexels.com/photos/4098232/pexels-photo-4098232.jpeg?auto=compress&cs=tinysrgb&w=900",
    href: "/treatments/counselling",
  },
];
