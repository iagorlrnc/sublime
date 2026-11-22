import Link from "next/link";
import { PlatformMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <PlatformMark className="h-20 w-20" />
      <p className="mt-8 font-display text-7xl font-black text-brand-700">404</p>
      <h1 className="mt-2 text-2xl font-extrabold">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-slate-500">O endereço que você tentou acessar não existe ou foi removido.</p>
      <Link href="/" className="btn btn-primary mt-8">Voltar ao início</Link>
    </div>
  );
}
