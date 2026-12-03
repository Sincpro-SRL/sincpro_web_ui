import type { ChatMessage, NavItem, SidebarAction } from "@sincpro/web-ui";
import {
  Building2,
  Copy,
  FileText,
  KeyRound,
  LogOut,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
} from "lucide-react";

/* A company's back office: its settings, its electronic invoice to turn on, its account. */

export const COMPANY_NAV: NavItem[] = [
  { id: "ventas", label: "Ventas", icon: ShoppingCart, count: 4 },
  { id: "facturas", label: "Facturas", icon: Receipt },
  { id: "contactos", label: "Contactos", icon: Users },
  { id: "documentos", label: "Documentos", icon: FileText, badge: "Nuevo" },
  { id: "ajustes", label: "Ajustes", icon: Settings },
];

export const COMPANY_BRAND = { label: "Sincpro", icon: Building2, badge: "Avanzado" };

export const ME = {
  name: "Andrés Gutiérrez Panoso",
  detail: "Administrador",
  org: "Sincpro S.R.L.",
};

export const MY_ACCOUNT: readonly SidebarAction[] = [
  { id: "perfil", label: "Mi perfil", icon: Users },
  { id: "clave", label: "Cambiar contraseña", icon: KeyRound },
  {
    id: "codigo",
    label: "Copiar código de soporte SP-00CED9",
    icon: Copy,
    copy: "SP-00CED9",
  },
  { id: "salir", label: "Salir", icon: LogOut, apart: true },
];

export type CompanySettings = {
  name: string;
  nit: string;
  email: string;
  phone: string;
  currency: string;
  invoiceNote: string;
};

export const COMPANY: CompanySettings = {
  name: "SINCPRO S.R.L.",
  nit: "1023456029",
  email: "facturacion@sincpro.com.bo",
  phone: "",
  currency: "BOB",
  invoiceNote: "Gracias por su preferencia.",
};

export const CURRENCIES = [
  { value: "BOB", label: "Bolivianos (Bs)" },
  { value: "USD", label: "Dólares (US$)" },
];

const at = (hours: number, minutes: number) => new Date(2026, 11, 2, hours, minutes);

/* What the channel looks like once the electronic invoice talks to it. */
export const INVOICE_CHANNEL: ChatMessage[] = [
  {
    id: "m1",
    author: "Impuestos Nacionales",
    body: "La factura FAC/2026/0115 fue observada: el NIT del cliente no está activo.",
    at: at(10, 42),
  },
  {
    id: "m2",
    author: "María Quispe",
    body: "¿Podés revisarla antes de que se venza el plazo de anulación?",
    at: at(10, 43),
  },
  {
    id: "m3",
    author: "Asistente Sincpro",
    body: "Encontré el NIT correcto en el contacto (1028764021). Preparé la nota de crédito y la factura nueva: quedan para que las apruebes.",
    at: at(10, 44),
  },
];
