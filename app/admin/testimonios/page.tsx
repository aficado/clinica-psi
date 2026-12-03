import { redirect } from "next/navigation";
export default function TestimoniosRedirect() {
  redirect("/admin/sitio?tab=nosotros");
}
