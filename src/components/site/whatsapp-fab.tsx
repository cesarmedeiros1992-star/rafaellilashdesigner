import { getSettings } from "@/lib/data";
import { waLink } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./icons";

/** Botão flutuante de WhatsApp (todas as páginas da área da cliente). */
export async function WhatsAppFab() {
  const s = await getSettings();
  return (
    <a
      href={waLink(s.whatsapp, "Oi, Rafaelli! Vim pelo site e gostaria de mais informações 💕")}
      target="_blank"
      rel="noopener"
      aria-label="Falar no WhatsApp"
      className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg shadow-black/20 transition-transform hover:scale-105"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
