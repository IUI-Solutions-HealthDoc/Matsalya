import { StoryEditor } from "@/components/stories/admin/story-editor";

export default async function EditStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // key: switching between stories starts a fresh form, never showing the previous story's values
  return <StoryEditor key={id} storyId={id} />;
}
