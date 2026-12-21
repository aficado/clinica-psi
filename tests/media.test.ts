import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";

const execFileAsync = promisify(execFile);

const tempStorageDir = mkdtempSync(join(tmpdir(), "raiz-viva-media-storage-"));
const tempWorkDir = mkdtempSync(join(tmpdir(), "raiz-viva-media-work-"));
const prevStorageDir = process.env.STORAGE_LOCAL_DIR;
const prevAccelPrefix = process.env.MEDIA_ACCEL_PREFIX;

process.env.STORAGE_LOCAL_DIR = tempStorageDir;
delete process.env.MEDIA_ACCEL_PREFIX;

const {
  MAX_LMS_IMAGE_BYTES,
  MAX_LMS_PDF_BYTES,
  deleteLmsFile,
  deleteVideoFile,
  detectLmsFileByMagicBytes,
  detectVideoByMagicBytes,
  getLmsFilePath,
  getLocalLmsFilesDir,
  getLocalVideosDir,
  getMediaAccelRedirectPath,
  isValidLmsFileName,
  isValidVideoFileName,
  parseByteRange,
  processUploadedVideoFromTempFile,
  saveLmsFileFromBuffer,
} = await import("@/lib/media");

describe("Bloque 1B: motor de video autohospedado", () => {
  after(() => {
    if (prevStorageDir === undefined) delete process.env.STORAGE_LOCAL_DIR;
    else process.env.STORAGE_LOCAL_DIR = prevStorageDir;

    if (prevAccelPrefix === undefined) delete process.env.MEDIA_ACCEL_PREFIX;
    else process.env.MEDIA_ACCEL_PREFIX = prevAccelPrefix;

    rmSync(tempStorageDir, { recursive: true, force: true });
    rmSync(tempWorkDir, { recursive: true, force: true });
  });

  it("1. detectVideoByMagicBytes valida MP4 y WebM y rechaza PNG/HTML/vacío", () => {
    const mp4 = Buffer.from([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
    assert.equal(detectVideoByMagicBytes(mp4), "mp4");

    const webm = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01]);
    assert.equal(detectVideoByMagicBytes(webm), "webm");

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    assert.equal(detectVideoByMagicBytes(png), null);

    const html = Buffer.from("<!doctype html><html><body>fake</body></html>");
    assert.equal(detectVideoByMagicBytes(html), null);

    assert.equal(detectVideoByMagicBytes(Buffer.alloc(0)), null);
    assert.equal(detectVideoByMagicBytes(Buffer.from([0x1a, 0x45])), null);
  });

  it("2. parseByteRange resuelve rangos completos, parciales, sufijos y fuera de rango", () => {
    assert.deepEqual(parseByteRange(null, 1000), { start: 0, end: 999, partial: false });
    assert.deepEqual(parseByteRange("", 1000), { start: 0, end: 999, partial: false });
    assert.deepEqual(parseByteRange("bytes=0-99", 1000), { start: 0, end: 99, partial: true });
    assert.deepEqual(parseByteRange("bytes=50-", 1000), { start: 50, end: 999, partial: true });
    assert.deepEqual(parseByteRange("bytes=-20", 1000), { start: 980, end: 999, partial: true });
    assert.deepEqual(parseByteRange("bytes=-5000", 100), { start: 0, end: 99, partial: true });
    assert.deepEqual(parseByteRange("bytes=50-5000", 100), { start: 50, end: 99, partial: true });

    assert.equal(parseByteRange("bytes=1000-1200", 1000), "unsatisfiable");
    assert.equal(parseByteRange("bytes=1000-", 1000), "unsatisfiable");
    assert.equal(parseByteRange("bytes=80-20", 1000), "unsatisfiable");
    assert.equal(parseByteRange("bytes=-0", 1000), "unsatisfiable");
    assert.equal(parseByteRange("bytes=-", 1000), "unsatisfiable");
    assert.equal(parseByteRange("items=0-10", 1000), "unsatisfiable");
    assert.equal(parseByteRange("bytes=0-10", 0), "unsatisfiable");
  });

  it("3. getMediaAccelRedirectPath responde según MEDIA_ACCEL_PREFIX y nombre válido", () => {
    const validName = "rvv-12345678-1234-4234-8234-1234567890ab.mp4";
    delete process.env.MEDIA_ACCEL_PREFIX;
    assert.equal(getMediaAccelRedirectPath(validName), null);

    process.env.MEDIA_ACCEL_PREFIX = "/protected-videos///";
    assert.equal(
      getMediaAccelRedirectPath(validName),
      `/protected-videos/${validName}`,
    );
    assert.equal(getMediaAccelRedirectPath("../etc/passwd"), null);
    assert.equal(getMediaAccelRedirectPath("otro.mp4"), null);
    delete process.env.MEDIA_ACCEL_PREFIX;
  });

  it("4. transcodifica un MP4 real de 1s, borra temporal, guarda en videos/ y deleteVideoFile lo elimina", async () => {
    const srcPath = join(tempWorkDir, "input-1s.mp4");
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc=duration=1:size=320x240:rate=15",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:duration=1",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-shortest",
      srcPath,
    ]);

    assert.equal(existsSync(srcPath), true);

    const res = await processUploadedVideoFromTempFile(srcPath);
    assert.equal(existsSync(srcPath), false, "El archivo temporal debe eliminarse siempre");
    assert.equal(res.ok, true, res.ok ? "" : res.error);
    if (!res.ok) return;

    assert.equal(isValidVideoFileName(res.fileName), true);
    assert.ok(res.durationSec >= 1, `durationSec esperado >= 1, recibido ${res.durationSec}`);
    assert.ok(res.sizeBytes > 0, "sizeBytes debe ser mayor a 0");
    assert.equal(res.streamUrl, `/api/media/video/${res.fileName}`);

    const savedPath = join(getLocalVideosDir(), res.fileName);
    assert.equal(existsSync(savedPath), true, "El MP4 transcodificado debe existir en videos/");

    await deleteVideoFile(res.fileName);
    assert.equal(existsSync(savedPath), false, "deleteVideoFile debe eliminar el archivo");

    // Llamar de nuevo no debe lanzar ENOENT
    await deleteVideoFile(res.fileName);
  });

  it("5. rechaza un archivo de texto falso renombrado a .mp4 y borra el temporal", async () => {
    const fakePath = join(tempWorkDir, "falso.mp4");
    await writeFile(fakePath, "esto no es un video real, es solo texto plano");

    const res = await processUploadedVideoFromTempFile(fakePath);
    assert.equal(res.ok, false);
    assert.equal(existsSync(fakePath), false, "El archivo temporal inválido debe eliminarse siempre");
  });

  it("6. detectLmsFileByMagicBytes valida PDF e imágenes reales y rechaza formatos falsos", () => {
    assert.deepEqual(detectLmsFileByMagicBytes(Buffer.from("%PDF-1.7\n...")), {
      kind: "pdf",
      ext: "pdf",
      mime: "application/pdf",
    });

    assert.deepEqual(
      detectLmsFileByMagicBytes(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
      ),
      { kind: "imagen", ext: "png", mime: "image/png" },
    );

    assert.deepEqual(detectLmsFileByMagicBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), {
      kind: "imagen",
      ext: "jpg",
      mime: "image/jpeg",
    });

    assert.deepEqual(detectLmsFileByMagicBytes(Buffer.from("GIF87a...")), {
      kind: "imagen",
      ext: "gif",
      mime: "image/gif",
    });

    assert.deepEqual(detectLmsFileByMagicBytes(Buffer.from("GIF89a...")), {
      kind: "imagen",
      ext: "gif",
      mime: "image/gif",
    });

    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0x00, 0x00, 0x00, 0x00]),
      Buffer.from("WEBP"),
    ]);
    assert.deepEqual(detectLmsFileByMagicBytes(webp), {
      kind: "imagen",
      ext: "webp",
      mime: "image/webp",
    });

    const avif = Buffer.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66,
    ]);
    assert.deepEqual(detectLmsFileByMagicBytes(avif), {
      kind: "imagen",
      ext: "avif",
      mime: "image/avif",
    });

    const avis = Buffer.from([
      0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x69, 0x66, 0x31, 0x61, 0x76, 0x69, 0x73,
    ]);
    assert.deepEqual(detectLmsFileByMagicBytes(avis), {
      kind: "imagen",
      ext: "avif",
      mime: "image/avif",
    });

    assert.equal(detectLmsFileByMagicBytes(Buffer.alloc(0)), null);
    assert.equal(detectLmsFileByMagicBytes(Buffer.from("<!doctype html>")), null);
    assert.equal(
      detectLmsFileByMagicBytes(
        Buffer.from([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]),
      ),
      null,
    );
  });

  it("7. saveLmsFileFromBuffer valida tipo, límites de tamaño, guarda en lms-files/ y deleteLmsFile elimina", async () => {
    const pdfBuf = Buffer.from("%PDF-1.4\n%test\n%%EOF");
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);

    assert.equal((await saveLmsFileFromBuffer(Buffer.alloc(0))).ok, false);
    assert.equal((await saveLmsFileFromBuffer(Buffer.from("fake pdf"))).ok, false);
    assert.equal((await saveLmsFileFromBuffer(pdfBuf, "imagen")).ok, false);
    assert.equal((await saveLmsFileFromBuffer(pngBuf, "pdf")).ok, false);

    // Excede límite de imagen (10 MB)
    const bigPng = Buffer.alloc(MAX_LMS_IMAGE_BYTES + 1);
    pngBuf.copy(bigPng);
    assert.equal((await saveLmsFileFromBuffer(bigPng, "imagen")).ok, false);

    // Excede límite de PDF (25 MB)
    const bigPdf = Buffer.alloc(MAX_LMS_PDF_BYTES + 1);
    pdfBuf.copy(bigPdf);
    assert.equal((await saveLmsFileFromBuffer(bigPdf, "pdf")).ok, false);

    // Guardado válido
    const savedPdf = await saveLmsFileFromBuffer(pdfBuf, "pdf");
    assert.equal(savedPdf.ok, true);
    if (!savedPdf.ok) return;
    assert.equal(isValidLmsFileName(savedPdf.fileName), true);
    assert.equal(savedPdf.kind, "pdf");
    assert.equal(savedPdf.mimeType, "application/pdf");
    assert.equal(savedPdf.sizeBytes, pdfBuf.length);

    const pdfPath = getLmsFilePath(savedPdf.fileName);
    assert.ok(pdfPath);
    assert.equal(pdfPath, join(getLocalLmsFilesDir(), savedPdf.fileName));
    assert.equal(existsSync(pdfPath), true);
    assert.equal(getLmsFilePath("../secret.pdf"), null);

    const savedPng = await saveLmsFileFromBuffer(pngBuf, "any");
    assert.equal(savedPng.ok, true);
    if (!savedPng.ok) return;
    assert.equal(savedPng.kind, "imagen");
    assert.equal(savedPng.mimeType, "image/png");

    // Eliminación
    assert.equal(await deleteLmsFile(savedPdf.fileName), true);
    assert.equal(existsSync(pdfPath), false);
    assert.equal(await deleteLmsFile(savedPdf.fileName), false);
    assert.equal(await deleteLmsFile("../invalid.pdf"), false);
    assert.equal(await deleteLmsFile(savedPng.fileName), true);
  });
});
