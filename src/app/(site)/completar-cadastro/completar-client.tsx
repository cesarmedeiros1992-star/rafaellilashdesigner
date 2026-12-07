"use client";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/site/profile-form";

export function CompletarClient({ next, defaultName }: { next: string; defaultName: string }) {
  const router = useRouter();
  return <ProfileForm defaultName={defaultName} onDone={() => { router.replace(next); router.refresh(); }} />;
}
