import { redirect } from "next/navigation";
export default function AjustesRedirect() {
  redirect("/admin/horarios?tab=politica");
}
