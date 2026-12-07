"use client";
import { useRouter } from "next/navigation";
import { LoginFlow } from "@/components/site/login-flow";
import { Alert } from "@/components/ui/kit";

export function EntrarClient({ next, linkError }: { next: string; linkError: boolean }) {
  const router = useRouter();
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/minha-conta";
  return (
    <>
      {linkError && <Alert tone="warning" className="mb-4">O link expirou ou já foi usado. Peça um novo código.</Alert>}
      <LoginFlow
        next={safe}
        onDone={({ needsProfile, isAdmin }) => {
          const dest = isAdmin && safe === "/minha-conta" ? "/admin" : safe;
          router.replace(needsProfile ? `/completar-cadastro?next=${encodeURIComponent(dest)}` : dest);
          router.refresh();
        }}
      />
    </>
  );
}
