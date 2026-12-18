import { MediaType } from "@/app/generated/prisma/enums";
import { createClient } from "@supabase/supabase-js";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
];

export async function isValidFile(
  file: File | null | undefined,
): Promise<boolean> {
  // Check null or undefined
  if (!file || !(file instanceof File)) {
    return false;
  }

  // Check file type
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    return false;
  }

  // Check file size
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return false;
  }

  // Read file signature (magic bytes)
  const buffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // JPEG
  if (file.type === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  // PNG
  if (file.type === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }

  // GIF
  if (file.type === "image/gif") {
    return (
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38
    );
  }

  // WEBP
  if (file.type === "image/webp") {
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }

  // PDF
  if (file.type === "application/pdf") {
    return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  }

  return false;
}

export const supabase = createClient(
  (process.env.SUPABASE_URL as string) || "",
  (process.env.SUPABASE_SECRET_KEY as string) || "",
  {
    auth: {
      autoRefreshToken: true,
      persistSession: false,
    },
  },
);

export function getMediaTypes(file: File):MediaType {
  if (file.type.startsWith("image/")) {
    return MediaType.IMAGE;
  } else if (file.type === "application/pdf") {
    return MediaType.PDF;
  } else {
    return MediaType.VIDEO;
  }
}


export function uniqueFileName(file: File): string {
  const extension = file.name.includes(".")
    ? file.name.slice(file.name.lastIndexOf(".")).toLowerCase
    : "";
  return `${Date.now()}-${crypto.randomUUID()}${extension}`;
}

export function uploadFileToSupabase(file: File) {
  return supabase.storage.from("media").upload(uniqueFileName(file), file, {
    contentType: file.type,
    upsert: false,
  });
}