import { redirect } from "next/navigation";
export default function ProfesionalesRedirect() {
  redirect("/admin/horarios?tab=profesionales");
}
