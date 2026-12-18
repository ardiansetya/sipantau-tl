import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

// shortcut: local disk storage, lost on Vercel redeploys; switch to UploadThing/Cloudinary/S3 for hosting.
export const UPLOAD_DIR = path.join(process.cwd(), "uploads");
export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_FILES = 5;

const ALLOWED: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".xlsx": ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ".xls": ["application/vnd.ms-excel"],
};

// Magic bytes so a renamed .exe cannot pass as a PDF just by its extension and claimed MIME.
const SIGNATURES: Record<string, number[]> = {
  ".pdf": [0x25, 0x50, 0x44, 0x46],
  ".png": [0x89, 0x50, 0x4e, 0x47],
  ".jpg": [0xff, 0xd8, 0xff],
  ".jpeg": [0xff, 0xd8, 0xff],
  ".xlsx": [0x50, 0x4b, 0x03, 0x04],
  ".xls": [0xd0, 0xcf, 0x11, 0xe0],
};

export type StoredFile = { fileName: string; fileUrl: string; mimeType: string; sizeBytes: number };

export function validateFile(name: string, type: string, size: number, head: Uint8Array): string | null {
  const ext = path.extname(name).toLowerCase();
  if (!ALLOWED[ext] || !ALLOWED[ext].includes(type)) return `Tipe file ${name} tidak diizinkan (PDF, gambar, Excel).`;
  if (size > MAX_BYTES) return `File ${name} melebihi 10 MB.`;
  if (!SIGNATURES[ext].every((b, i) => head[i] === b)) return `Isi file ${name} tidak sesuai ekstensinya.`;
  return null;
}

/** Validates all files first, then writes them under random names. Returns error or stored files. */
export async function saveUploads(formData: FormData, field = "files"): Promise<{ error: string } | { files: StoredFile[] }> {
  const files = formData.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return { error: `Maksimal ${MAX_FILES} file per unggahan.` };
  const buffers = await Promise.all(files.map(async (f) => new Uint8Array(await f.arrayBuffer())));
  for (const [i, f] of files.entries()) {
    const err = validateFile(f.name, f.type, f.size, buffers[i]);
    if (err) return { error: err };
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  const stored: StoredFile[] = [];
  for (const [i, f] of files.entries()) {
    const fileUrl = randomUUID() + path.extname(f.name).toLowerCase();
    await writeFile(path.join(UPLOAD_DIR, fileUrl), buffers[i]);
    stored.push({ fileName: path.basename(f.name).slice(0, 190), fileUrl, mimeType: f.type, sizeBytes: f.size });
  }
  return { files: stored };
}
