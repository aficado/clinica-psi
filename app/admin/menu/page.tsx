import { redirect } from "next/navigation";
export default function MenuRedirect() {
  redirect("/admin/sitio?tab=contacto");
}
