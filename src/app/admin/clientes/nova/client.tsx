"use client";
import { useRouter } from "next/navigation";
import { NewClientForm } from "@/components/admin/new-client-form";

export function NovaClienteClient() {
  const router = useRouter();
  return <NewClientForm onCreated={(c) => router.push(`/admin/clientes/${c.id}?nova=1`)} />;
}
