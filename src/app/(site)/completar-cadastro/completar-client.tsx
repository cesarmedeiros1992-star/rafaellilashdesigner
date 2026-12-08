"use client";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/site/profile-form";

export function CompletarClient({ next, defaultName, defaultWhatsapp = "", defaultBirthDate = "" }: { next: string; defaultName: string; defaultWhatsapp?: string; defaultBirthDate?: string }) {
  const router = useRouter();
  return <ProfileForm defaultName={defaultName} defaultWhatsapp={defaultWhatsapp} defaultBirthDate={defaultBirthDate} onDone={() => { router.replace(next); router.refresh(); }} />;
}
