"use client";
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { publicImageUrl, uploadPublicImage } from "@/lib/upload-image";
import { Button } from "@/components/ui/kit";

/** Campo de foto com prévia: envia ao escolher e devolve o caminho no Storage. */
export function ImageUpload({ value, onChange, folder, maxSize, accept = "image/jpeg,image/png,image/webp", hint }: {
  value: string; onChange: (path: string) => void; folder: string; maxSize?: number; accept?: string; hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = publicImageUrl(value);

  async function pick(file: File) {
    setBusy(true); setError(null);
    const r = await uploadPublicImage(file, folder, maxSize);
    setBusy(false);
    if (r.ok) onChange(r.path); else setError(r.error);
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-nude-dark bg-nude/40">
          {busy ? <Loader2 className="size-6 animate-spin text-ink/50" />
            // eslint-disable-next-line @next/next/no-img-element
            : url ? <img src={url} alt="Prévia" className="size-full object-cover" />
            : <ImagePlus className="size-7 text-ink/35" />}
        </div>
        <div className="flex flex-col gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Enviando…" : url ? "Trocar foto" : "Escolher foto"}
          </Button>
          {url && !busy && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}><Trash2 className="size-4" /> Remover</Button>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      {hint && !error && <p className="text-xs text-ink/55">{hint}</p>}
    </div>
  );
}
