"use client";
import { createClient } from "@/lib/supabase/browser";

/** URL pública de um arquivo do bucket public-assets (versão para o navegador). */
export function publicImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path) || path.startsWith("/")) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-assets/${path}`;
}

/**
 * Reduz a foto no próprio aparelho (máx. `maxSize` px no maior lado, WebP) antes de enviar.
 * Fotos de celular têm 2–8 MB; depois disto ficam com ~150–400 KB, o que deixa o site rápido.
 * SVG é enviado como está.
 */
async function shrink(file: File, maxSize: number): Promise<Blob> {
  if (file.type === "image/svg+xml") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Não consegui ler esta imagem. Use uma foto JPG, PNG ou WebP.");
  }
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.85));
  if (!blob) throw new Error("Não consegui preparar a imagem.");
  return blob;
}

/**
 * Envia direto do navegador para o Storage do Supabase, com a sessão da ADM.
 * (Não passa pela Server Action, que limita o envio a 1 MB.) A política do bucket
 * "public-assets" só permite escrita para administradoras.
 */
export async function uploadPublicImage(file: File, folder: string, maxSize = 1600): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  if (!file.type.startsWith("image/")) return { ok: false, error: "Escolha um arquivo de imagem." };
  if (file.size > 25 * 1024 * 1024) return { ok: false, error: "Imagem muito grande (máx. 25 MB)." };
  try {
    const blob = await shrink(file, maxSize);
    const ext = blob.type === "image/svg+xml" ? "svg" : "webp";
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from("public-assets").upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) {
      console.error("[upload]", error.message);
      return { ok: false, error: /row-level|unauthorized|403/i.test(error.message) ? "Sem permissão para enviar fotos. Entre novamente como administradora." : "Falha ao enviar a imagem. Tente de novo." };
    }
    return { ok: true, path };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Falha ao enviar a imagem." };
  }
}
