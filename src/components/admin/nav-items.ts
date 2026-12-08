import { CalendarDays, Crown, LayoutDashboard, MessageCircle, Scissors, ScrollText, Settings, Users, Wallet } from "lucide-react";

/**
 * Itens do menu do painel. Fica FORA do arquivo "use client" (nav.tsx) porque o
 * layout do servidor também percorre esta lista: um Server Component não enxerga
 * valores exportados por módulos de cliente (só componentes).
 */
export const ADMIN_NAV = [
  { href: "/admin", label: "Início", icon: LayoutDashboard, mobile: true },
  { href: "/admin/agenda", label: "Agenda", icon: CalendarDays, mobile: true },
  { href: "/admin/clientes", label: "Clientes", icon: Users, mobile: true },
  { href: "/admin/assinantes", label: "Assinantes", icon: Crown },
  { href: "/admin/financeiro", label: "Financeiro", icon: Wallet, mobile: true },
  { href: "/admin/mensagens", label: "Mensagens", icon: MessageCircle, mobile: true },
  { href: "/admin/servicos", label: "Serviços", icon: Scissors },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
  { href: "/admin/auditoria", label: "Auditoria", icon: ScrollText },
];
