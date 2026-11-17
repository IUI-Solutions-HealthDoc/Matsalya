import { TreatmentEditor } from "@/components/treatments/admin/treatment-editor";

export default async function EditTreatmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // key: switching between treatments starts a fresh form
  return <TreatmentEditor key={id} treatmentId={id} />;
}
