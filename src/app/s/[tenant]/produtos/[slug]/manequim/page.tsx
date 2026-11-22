import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VirtualMannequinStudio } from "@/components/site/VirtualMannequinStudio";
import { getCompanyBySlug, getProductBySlug, getSettings } from "@/lib/data";

export const revalidate = 60;

type Params = Promise<{ tenant: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant, slug } = await params;
  const company = await getCompanyBySlug(tenant);
  const product = company ? await getProductBySlug(company.id, slug) : null;
  if (!product) return { title: "Manequim virtual" };
  return {
    title: `Manequim Virtual 3D — ${product.name}`,
    description: `Ajuste suas medidas no manequim 3D e descubra o tamanho ideal de ${product.name}.`,
  };
}

export default async function ProductMannequinPage({ params }: { params: Params }) {
  const { tenant, slug } = await params;
  const company = await getCompanyBySlug(tenant);
  // O provador 3D é um recurso do plano da empresa
  if (!company || company.features.provador_3d === false) notFound();
  const product = await getProductBySlug(company.id, slug);
  if (!product) notFound();

  const settings = await getSettings(company.id);

  return (
    <div className="bg-slate-50/70">
      <VirtualMannequinStudio product={product} whatsapp={settings.whatsapp} storeName={settings.store_name} />
    </div>
  );
}
