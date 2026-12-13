import "server-only";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import { MAX_UPLOAD_BYTES } from "./constants";

// Image storage: Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise a local folder
// (served by src/app/uploads/[file]/route.ts). Local disk is fine for development or a
// server with a persistent volume (UPLOAD_DIR), but NOT for Vercel.

export const LOCAL_FILE_RE = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export function uploadDir() {
  return process.env.UPLOAD_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads");
}

/** Detect real file type from magic bytes — never trust the browser-provided MIME type or file name. */
function sniffImage(buf: Buffer): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: "png", mime: "image/png" };
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  return null;
}

export class UploadError extends Error {}

export async function saveImage(file: File): Promise<string> {
  if (file.size === 0) throw new UploadError("Empty file");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("File too large (max 4MB)");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(buf);
  if (!type) throw new UploadError("Only JPG, PNG or WEBP images are allowed");

  const name = `${crypto.randomUUID()}.${type.ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`products/${name}`, buf, {
      access: "public",
      contentType: type.mime,
      addRandomSuffix: false,
    });
    return blob.url;
  }

  if (process.env.NODE_ENV === "production" && !process.env.UPLOAD_DIR) {
    throw new UploadError("Image storage is not configured (set BLOB_READ_WRITE_TOKEN or UPLOAD_DIR)");
  }
  await fs.mkdir(/*turbopackIgnore: true*/ uploadDir(), { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ uploadDir(), name), buf);
  return `/uploads/${name}`;
}

export async function deleteImage(url: string): Promise<void> {
  try {
    if (url.startsWith("/uploads/")) {
      const name = url.slice("/uploads/".length);
      if (LOCAL_FILE_RE.test(name)) await fs.unlink(path.join(/*turbopackIgnore: true*/ uploadDir(), name));
    } else if (isBlobUrl(url) && process.env.BLOB_READ_WRITE_TOKEN) {
      const { del } = await import("@vercel/blob");
      await del(url);
    }
  } catch (e) {
    console.warn("deleteImage failed", e);
  }
}

export function isBlobUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/** Only accept image URLs that our own upload pipeline produced. */
export function isAllowedImageUrl(url: string) {
  if (url.startsWith("/uploads/")) return LOCAL_FILE_RE.test(url.slice(9));
  return isBlobUrl(url);
}
