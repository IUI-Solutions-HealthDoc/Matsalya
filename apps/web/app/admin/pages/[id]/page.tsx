import { PageEditor } from "@/components/pages/admin/page-editor";

export default async function EditPagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // key: switching between pages starts a fresh form, never showing the previous page's values
  return <PageEditor key={id} pageId={id} />;
}
