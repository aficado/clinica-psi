import nodemailer from "nodemailer";
import { getSiteProfile, getEffectiveNotifyEmail } from "@/lib/profile";
import { formatDateLongEs } from "@/lib/tz";
import { modalityLabel, timeLabel } from "@/lib/utils";

export interface EmailSendResult {
  sent: boolean;
  provider: "resend" | "smtp" | "sin_credenciales" | "error";
  detail?: string;
}

export interface EmailAppointmentInfo {
  token: string;
  serviceName: string;
  durationMin: number;
  modality: string;
  dateIso: string;
  hour: number;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  note: string;
}

function escHtml(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildManageUrl(token: string): string {
  const base = (process.env.APP_URL ?? "").trim().replace(/\/$/, "");
  return base ? `${base}/mi-cita/${token}` : `/mi-cita/${token}`;
}

export function buildAdminBookingEmail(appt: EmailAppointmentInfo): {
  subject: string;
  text: string;
  html: string;
} {
  const profile = getSiteProfile();
  const fecha = formatDateLongEs(appt.dateIso, profile.timeZone);
  const hora = timeLabel(appt.hour);
  const mod = modalityLabel(appt.modality);
  const manageUrl = buildManageUrl(appt.token);

  const subject = `Nueva cita: ${appt.serviceName} · ${fecha} ${hora} (${appt.patientName})`;
  const text = [
    `Nueva cita registrada en ${profile.brandName}.`,
    "",
    `Servicio: ${appt.serviceName} (${appt.durationMin} min)`,
    `Modalidad: ${mod}`,
    `Fecha y hora: ${fecha} · ${hora} (${profile.timeZone})`,
    `Paciente: ${appt.patientName}`,
    `Correo: ${appt.patientEmail}`,
    `Teléfono: ${appt.patientPhone || "No proporcionado"}`,
    `Nota: ${appt.note || "Sin nota"}`,
    `Código: ${appt.token}`,
    `Gestión: ${manageUrl}`,
  ].join("\n");

  const rows: Array<[string, string]> = [
    ["Servicio", `${appt.serviceName} (${appt.durationMin} min)`],
    ["Modalidad", mod],
    ["Fecha y hora", `${fecha} · ${hora}`],
    ["Paciente", appt.patientName],
    ["Correo", appt.patientEmail],
    ["Teléfono", appt.patientPhone || "No proporcionado"],
    ["Nota", appt.note || "Sin nota"],
    ["Código", appt.token],
  ];

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;background:#f5efe6;padding:24px;color:#1f2a27;">
      <div style="background:#ffffff;border:1px solid #d9dfd9;border-radius:16px;padding:24px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#3f5e52;">${escHtml(profile.brandName)} · Nueva cita</p>
        <h1 style="margin:0 0 16px;font-size:20px;color:#1f2a27;">${escHtml(appt.serviceName)}</h1>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          <tbody>
            ${rows
              .map(
                ([k, v]) => `<tr>
                  <td style="padding:8px 10px 8px 0;border-bottom:1px solid #ece9e2;font-weight:600;color:#4c5b55;width:130px;">${escHtml(k)}</td>
                  <td style="padding:8px 0;border-bottom:1px solid #ece9e2;color:#1f2a27;">${escHtml(v)}</td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>
        <p style="margin:16px 0 0;font-size:13px;color:#4c5b55;">Enlace: <code>${escHtml(manageUrl)}</code></p>
      </div>
    </div>`;

  return { subject, text, html };
}

export function buildPatientEmail(
  kind: "confirmacion" | "confirmacion_reprogramada" | "recordatorio" | "cancelacion",
  appt: EmailAppointmentInfo,
): { subject: string; text: string; html: string } {
  const profile = getSiteProfile();
  const fecha = formatDateLongEs(appt.dateIso, profile.timeZone);
  const hora = timeLabel(appt.hour);
  const mod = modalityLabel(appt.modality);
  const manageUrl = buildManageUrl(appt.token);

  const titles: Record<typeof kind, string> = {
    confirmacion: "Tu cita está confirmada",
    confirmacion_reprogramada: "Tu cita fue reprogramada",
    recordatorio: "Recordatorio de tu próxima cita",
    cancelacion: "Tu cita fue cancelada",
  };

  const subject = `${titles[kind]} · ${appt.serviceName} (${fecha} ${hora})`;
  const text = [
    `${titles[kind]} en ${profile.brandName}.`,
    "",
    `Especialista: ${profile.professionalName}`,
    `Servicio: ${appt.serviceName} (${appt.durationMin} min)`,
    `Modalidad: ${mod}`,
    `Fecha y hora: ${fecha} · ${hora}`,
    kind !== "cancelacion" ? `Gestionar cita: ${manageUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;background:#f5efe6;padding:24px;color:#1f2a27;">
      <div style="background:#ffffff;border:1px solid #d9dfd9;border-radius:16px;padding:24px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:600;color:#3f5e52;">${escHtml(profile.brandName)}</p>
        <h1 style="margin:0 0 12px;font-size:20px;color:#1f2a27;">${escHtml(titles[kind])}</h1>
        <p style="margin:0 0 16px;font-size:14px;color:#4c5b55;">Hola ${escHtml(appt.patientName)}, estos son los detalles de tu sesión con ${escHtml(profile.professionalName)}:</p>
        <p style="margin:0 0 6px;font-size:14px;"><strong>Servicio:</strong> ${escHtml(appt.serviceName)} (${appt.durationMin} min)</p>
        <p style="margin:0 0 6px;font-size:14px;"><strong>Modalidad:</strong> ${escHtml(mod)}</p>
        <p style="margin:0 0 16px;font-size:14px;"><strong>Fecha y hora:</strong> ${escHtml(fecha)} · ${escHtml(hora)}</p>
        ${
          kind !== "cancelacion"
            ? `<p style="margin:0;font-size:13px;color:#4c5b55;">Consultar, reprogramar o cancelar: <a href="${escHtml(manageUrl)}" style="color:#3f5e52;">${escHtml(manageUrl)}</a></p>`
            : ""
        }
      </div>
    </div>`;

  return { subject, text, html };
}

export async function sendMailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  if (!params.to.trim()) {
    return { sent: false, provider: "sin_credenciales", detail: "Destinatario vacío." };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.EMAIL_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    "Citas <onboarding@resend.dev>";

  if (resendKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) return { sent: true, provider: "resend" };
      const body = await res.text().catch(() => "");
      return { sent: false, provider: "error", detail: `Resend HTTP ${res.status}: ${body.slice(0, 180)}` };
    } catch (err) {
      return { sent: false, provider: "error", detail: String(err).slice(0, 180) };
    }
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return { sent: true, provider: "smtp" };
    } catch (err) {
      return { sent: false, provider: "error", detail: String(err).slice(0, 180) };
    }
  }

  return {
    sent: false,
    provider: "sin_credenciales",
    detail: "Configura RESEND_API_KEY o SMTP_* en .env.local para habilitar envíos reales.",
  };
}

export function getAdminNotifyRecipient(): string {
  return getEffectiveNotifyEmail();
}
