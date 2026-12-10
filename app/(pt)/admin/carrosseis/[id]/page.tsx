import { redirect } from "next/navigation";

/** Old links to the form editor open the same post in the Studio. */
export default async function AdminCarrosselEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/estudio/${encodeURIComponent(id)}`);
}
