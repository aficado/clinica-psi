import { getDb } from "@/lib/db";
import { hashPassword } from "@/lib/auth-core";
import { getSiteProfile } from "@/lib/profile";
import { listAllServices, upsertService } from "@/lib/services";
import { getRules } from "@/lib/schedule";
import { seedDefaultContentCategories } from "@/lib/content";

function seedAdmin(): void {
  const db = getDb();
  const existing = (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c;
  if (existing > 0) {
    console.log("seed: ya existe un usuario administrador.");
    return;
  }

  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD?.trim();
  const fullName = process.env.INITIAL_ADMIN_NAME?.trim() || "Administrador";

  if (!email || !password || password.length < 8) {
    throw new Error(
      "Define INITIAL_ADMIN_EMAIL e INITIAL_ADMIN_PASSWORD (mín. 8 caracteres) en .env.local antes de correr `npm run seed`.",
    );
  }

  const now = Date.now();
  db.prepare(
    `INSERT INTO users (email, password_hash, full_name, role, active, created_at, updated_at)
     VALUES (?, ?, ?, 'admin', 1, ?, ?)`,
  ).run(email, hashPassword(password), fullName, now, now);

  console.log(`seed: administrador inicial creado (${email}).`);
}

function seedServices(): void {
  const existing = listAllServices();
  if (existing.length > 0) {
    console.log(`seed: ya existen ${existing.length} servicios.`);
    return;
  }

  const defaults = [
    {
      name: "Terapia psicológica individual",
      category: "Psicología",
      durationMin: 50,
      bufferMin: 10,
      priceMxn: 800,
      modalities: ["presencial", "enlinea"] as Array<"presencial" | "enlinea">,
      summary: "Espacio confidencial para manejar ansiedad, estrés laboral, duelos y toma de decisiones.",
      description:
        "Sesiones enfocadas en identificar patrones emocionales y darte herramientas prácticas basadas en evidencia para tu vida diaria.",
      benefits: [
        "Evaluación inicial y plan de objetivos claro",
        "Herramientas prácticas aplicables entre sesiones",
        "Seguimiento flexible presencial o por videollamada",
      ],
      faq: [
        { q: "¿Necesito preparación previa?", a: "No. En la primera sesión conversamos sobre tu motivo de consulta y definimos objetivos." },
        { q: "¿Cada cuánto son las sesiones?", a: "Generalmente semanales o quincenales según tu proceso." },
      ],
    },
    {
      name: "Terapia de pareja",
      category: "Psicología",
      durationMin: 60,
      bufferMin: 10,
      priceMxn: 1100,
      modalities: ["presencial", "enlinea"] as Array<"presencial" | "enlinea">,
      summary: "Acompañamiento estructurado para fortalecer comunicación, acuerdos y resolución de conflictos.",
      description:
        "Un entorno neutral donde ambos pueden expresarse con respeto, detectar dinámicas repetitivas y construir acuerdos saludables.",
      benefits: [
        "Mejora concreta en comunicación y escucha",
        "Acuerdos claros para desacuerdos cotidianos",
        "Acompañamiento imparcial y respetuoso",
      ],
      faq: [
        { q: "¿Deben asistir ambos desde la primera cita?", a: "Sí, la sesión de valoración se realiza en conjunto." },
      ],
    },
    {
      name: "Valoración emocional y orientación",
      category: "Psicología",
      durationMin: 50,
      bufferMin: 10,
      priceMxn: 750,
      modalities: ["presencial", "enlinea"] as Array<"presencial" | "enlinea">,
      summary: "Primera consulta diagnóstica para aclarar qué tipo de acompañamiento necesitas.",
      description:
        "Ideal si es tu primera vez en terapia o buscas una orientación clara sobre el enfoque más adecuado para tu situación actual.",
      benefits: [
        "Mapa claro de tu situación actual",
        "Recomendación de plan de trabajo realista",
        "Resolución de dudas sobre el proceso terapéutico",
      ],
      faq: [],
    },
    {
      name: "Masaje terapéutico descontracturante",
      category: "Bienestar corporal",
      durationMin: 60,
      bufferMin: 15,
      priceMxn: 850,
      modalities: ["presencial"] as Array<"presencial" | "enlinea">,
      summary: "Liberación de tensión muscular acumulada en cuello, hombros y espalda baja.",
      description:
        "Técnica manual enfocada en reducir rigidez postural, sobrecarga por estrés y molestias musculares crónicas.",
      benefits: [
        "Alivio progresivo de contracturas y rigidez",
        "Mejora de movilidad y descanso nocturno",
        "Atención adaptada a tu tolerancia de presión",
      ],
      faq: [
        { q: "¿Esta sesión es solo presencial?", a: "Sí, se realiza únicamente en consultorio." },
      ],
    },
  ];

  for (const s of defaults) {
    upsertService({ ...s, imageUrl: "", visible: true });
  }
  console.log(`seed: ${defaults.length} servicios iniciales sembrados.`);
}

getSiteProfile();
getRules();
seedAdmin();
seedServices();
const seededCats = seedDefaultContentCategories();
if (seededCats > 0) {
  console.log(`seed: ${seededCats} categorías iniciales de contenido sembradas.`);
}
console.log("seed: completado.");
