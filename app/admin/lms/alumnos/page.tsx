import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { listRegisteredStudents } from "@/lib/lms";

export const dynamic = "force-dynamic";

function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(ts));
  } catch {
    return "—";
  }
}

export default async function AdminLmsStudentsPage() {
  const user = await getCurrentAdmin();
  if (!user) {
    redirect("/admin/login?next=/admin/lms/alumnos");
  }

  const students = listRegisteredStudents();

  return (
    <div className="space-y-6">
      <header className="flex items-baseline gap-3">
        <h1 className="font-display text-2xl font-medium text-ink sm:text-[28px]">
          Alumnos
        </h1>
        <span className="text-sm tabular-nums text-ink-soft/75">
          {students.length}
        </span>
      </header>

      {students.length === 0 ? (
        <div className="rounded-xl border border-ink/10 bg-white px-5 py-10 text-center text-sm text-ink-soft/75">
          Sin alumnos registrados
        </div>
      ) : (
        <>
          {/* Tarjetas en móvil */}
          <div className="space-y-3 md:hidden">
            {students.map((student) => (
              <article
                key={student.id}
                className="space-y-3 rounded-xl border border-ink/10 bg-white p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">
                    {student.fullName}
                  </p>
                  <p className="truncate text-xs text-ink-soft">
                    {student.email}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-ink-soft/75">
                    {student.phone || "—"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3 text-xs tabular-nums text-ink-soft">
                  <span>
                    {student.activeCourses}{" "}
                    {student.activeCourses === 1 ? "activo" : "activos"}
                    {student.pendingCourses > 0
                      ? ` · ${student.pendingCourses} ${student.pendingCourses === 1 ? "pendiente" : "pendientes"}`
                      : ""}
                  </span>
                  <span>{student.avgProgressPercent}%</span>
                  <span className="text-ink-soft/75">
                    {formatDate(student.createdAt)}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {/* Tabla escritorio */}
          <div className="hidden overflow-hidden rounded-xl border border-ink/10 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 bg-sand/40 text-xs font-medium text-ink-soft">
                  <tr>
                    <th className="px-5 py-3 font-medium">Nombre</th>
                    <th className="px-4 py-3 font-medium">Correo</th>
                    <th className="px-4 py-3 font-medium">Teléfono</th>
                    <th className="px-4 py-3 font-medium">Cursos</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Avance promedio
                    </th>
                    <th className="px-5 py-3 text-right font-medium">
                      Registro
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {students.map((student) => (
                    <tr
                      key={student.id}
                      className="align-middle hover:bg-sand/40"
                    >
                      <td className="px-5 py-3.5 font-medium text-ink">
                        {student.fullName}
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        {student.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-ink-soft">
                        {student.phone || "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-ink-soft">
                        <span>
                          {student.activeCourses}{" "}
                          {student.activeCourses === 1 ? "activo" : "activos"}
                        </span>
                        {student.pendingCourses > 0 ? (
                          <span className="ml-2 inline-flex items-center gap-1.5 text-ink">
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-terracotta"
                              aria-hidden="true"
                            />
                            {student.pendingCourses}{" "}
                            {student.pendingCourses === 1
                              ? "pendiente"
                              : "pendientes"}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs tabular-nums text-ink">
                        {student.avgProgressPercent}%
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs tabular-nums text-ink-soft">
                        {formatDate(student.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
