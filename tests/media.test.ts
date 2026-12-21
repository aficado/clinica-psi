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
  deleteVideoFile,
  detectVideoByMagicBytes,
  getLocalVideosDir,
  getMediaAccelRedirectPath,
  isValidVideoFileName,
  parseByteRange,
  processUploadedVideoFromTempFile,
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
});
