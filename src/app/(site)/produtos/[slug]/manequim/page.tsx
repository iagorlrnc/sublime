import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VirtualMannequinStudio } from "@/components/site/VirtualMannequinStudio";
import { getProductBySlug, getSettings } from "@/lib/data";

export const revalidate = 60;

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Manequim virtual" };
  return {
    title: `Manequim Virtual 3D — ${product.name}`,
    description: `Ajuste suas medidas no manequim 3D e descubra o tamanho ideal de ${product.name} na 63 Uniformes.`,
  };
}

export default async function ProductMannequinPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const settings = await getSettings();

  return (
    <div className="bg-slate-50/70">
      <VirtualMannequinStudio product={product} whatsapp={settings.whatsapp} storeName={settings.store_name} />
    </div>
  );
}
