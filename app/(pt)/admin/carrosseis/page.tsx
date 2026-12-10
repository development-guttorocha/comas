import { redirect } from "next/navigation";

/** Carrosséis was the old form editor. All posts now live in the Studio ("Meus posts"). */
export default function AdminCarrosseisPage() {
  redirect("/admin/estudio");
}
