"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, ExternalLink, Plus, X } from "lucide-react";
import { saveProduct } from "@/app/admin/actions/products";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { SizeChartEditor } from "@/components/admin/SizeChartEditor";
import { Checkbox, FormMessage, SubmitButton } from "@/components/admin/ui";
import { useAdminPrefix } from "@/lib/admin-prefix";
import type { ActionResult, Category, ColorOption, Product, SizeChart, SizeChartTemplate } from "@/lib/types";
import { CUSTOMIZATION_OPTIONS, DEFAULT_SIZES, cn, slugify } from "@/lib/utils";

const PRESET_COLORS: ColorOption[] = [
  { name: "Azul Royal", hex: "#1D1FD8" },
  { name: "Azul Marinho", hex: "#1E293B" },
  { name: "Branco", hex: "#FFFFFF" },
  { name: "Preto", hex: "#111111" },
  { name: "Cinza Mescla", hex: "#9CA3AF" },
  { name: "Vermelho", hex: "#DC2626" },
  { name: "Verde", hex: "#16A34A" },
  { name: "Amarelo", hex: "#FACC15" },
  { name: "Laranja", hex: "#EA580C" },
];

interface Props {
  product?: Product | null;
  categories: Category[];
  templates: SizeChartTemplate[];
  siteUrl?: string;
}

export function ProductForm({ product, categories, templates, siteUrl }: Props) {
  const prefix = useAdminPrefix();
  const [state, action] = useActionState<ActionResult | null, FormData>(saveProduct, null);

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));

  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [colors, setColors] = useState<ColorOption[]>(product?.colors ?? []);
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#1D1FD8");

  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? ["P", "M", "G", "GG", "XG"]);
  const [customSize, setCustomSize] = useState("");
  const [sizeChart, setSizeChart] = useState<SizeChart>(product?.size_chart ?? { columns: [], rows: [] });

  const extraCustomizations = (product?.customization ?? []).filter((c) => !CUSTOMIZATION_OPTIONS.includes(c));

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const toggleSize = (s: string) => {
    setSizes((prev) => (prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]));
  };

  const addCustomSize = () => {
    const clean = customSize.trim().toUpperCase();
    if (!clean) return;
    if (!sizes.includes(clean)) setSizes((prev) => [...prev, clean]);
    setCustomSize("");
  };

  const addColor = (color: ColorOption) => {
    const cleanName = color.name.trim();
    if (!cleanName) return;
    if (colors.some((c) => c.name.toLowerCase() === cleanName.toLowerCase())) return;
    setColors((prev) => [...prev, { name: cleanName, hex: color.hex }]);
  };

  return (
    <form action={action} className="space-y-6">
      {product?.id && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="images_json" value={JSON.stringify(images)} />
      <input type="hidden" name="colors_json" value={JSON.stringify(colors)} />
      <input type="hidden" name="sizes_json" value={JSON.stringify(sizes)} />
      <input type="hidden" name="size_chart_json" value={JSON.stringify(sizeChart)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`${prefix}/produtos`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> Voltar aos produtos
        </Link>
        <div className="flex items-center gap-2">
          {product && siteUrl && (
            <a
              href={`${siteUrl.replace(/\/$/, "")}/produtos/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <ExternalLink className="h-4 w-4" /> Ver na vitrine
            </a>
          )}
          <SubmitButton>{product ? "Salvar alterações" : "Criar produto"}</SubmitButton>
        </div>
      </div>

      <FormMessage state={state} />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* COLUNA PRINCIPAL */}
        <div className="space-y-6">
          {/* Informações básicas */}
          <section className="card space-y-4 p-6">
            <h2 className="text-lg font-extrabold">Informações básicas</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="p-name">Nome do produto *</label>
                <input
                  id="p-name"
                  name="name"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="input"
                  placeholder="Ex.: Camisa de Pesca Manga Longa UV50+"
                />
              </div>
              <div>
                <label className="label" htmlFor="p-slug">Slug (URL) *</label>
                <input
                  id="p-slug"
                  name="slug"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(slugify(e.target.value));
                  }}
                  className="input font-mono text-xs"
                  placeholder="camisa-de-pesca-manga-longa"
                />
                <p className="hint">/produtos/{slug || "..."}</p>
              </div>
              <div>
                <label className="label" htmlFor="p-category">Categoria</label>
                <select id="p-category" name="category_id" defaultValue={product?.category_id ?? ""} className="input">
                  <option value="">Sem categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="p-short">Resumo (exibido no card da vitrine)</label>
                <input
                  id="p-short"
                  name="short_description"
                  defaultValue={product?.short_description ?? ""}
                  className="input"
                  placeholder="Uma frase objetiva destacando tecido, proteção ou diferencial"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="p-desc">Descrição completa</label>
                <textarea
                  id="p-desc"
                  name="description"
                  rows={5}
                  defaultValue={product?.description ?? ""}
                  className="input"
                  placeholder="Descreva detalhes do acabamento, indicações de uso, personalização inclusa..."
                />
              </div>
            </div>
          </section>

          {/* Galeria de imagens */}
          <section className="card space-y-4 p-6">
            <div>
              <h2 className="text-lg font-extrabold">Fotos do produto</h2>
              <p className="text-xs text-slate-500">A primeira foto aparece como capa na vitrine. Você pode reordenar ou trocar a capa.</p>
            </div>
            <ImageUpload multiple folder="produtos" value={images} onChange={setImages} />
          </section>

          {/* Cores */}
          <section className="card space-y-4 p-6">
            <div>
              <h2 className="text-lg font-extrabold">Cores disponíveis</h2>
              <p className="text-xs text-slate-500">Clique nas cores rápidas ou adicione uma cor personalizada.</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_COLORS.map((preset) => {
                const exists = colors.some((c) => c.name.toLowerCase() === preset.name.toLowerCase());
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => addColor(preset)}
                    disabled={exists}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition",
                      exists ? "border-brand-200 bg-brand-50 text-brand-700 opacity-60" : "border-slate-200 bg-white text-slate-700 hover:border-brand-300",
                    )}
                  >
                    <span className="h-3.5 w-3.5 rounded-full ring-1 ring-slate-300" style={{ backgroundColor: preset.hex }} />
                    {preset.name}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="h-10 w-12 cursor-pointer rounded-xl border border-slate-300 bg-white p-1"
                aria-label="Cor"
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addColor({ name: newColorName, hex: newColorHex });
                    setNewColorName("");
                  }
                }}
                placeholder="Nome da cor (ex.: Azul Turquesa)"
                className="input flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  addColor({ name: newColorName, hex: newColorHex });
                  setNewColorName("");
                }}
                className="btn btn-secondary btn-sm"
              >
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>

            {colors.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {colors.map((c, idx) => (
                  <span key={`${c.name}-${idx}`} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pr-2 pl-2.5 text-xs font-semibold text-slate-800">
                    <span className="h-4 w-4 rounded-full ring-1 ring-slate-300" style={{ backgroundColor: c.hex }} />
                    {c.name}
                    <button
                      type="button"
                      onClick={() => setColors((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      aria-label={`Remover ${c.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Tamanhos & Tabela de Medidas */}
          <section className="card space-y-5 p-6">
            <div>
              <h2 className="text-lg font-extrabold">Tamanhos e tabela de medidas</h2>
              <p className="text-xs text-slate-500">
                Os tamanhos selecionados aparecem como botões interativos nos detalhes do produto, exibindo automaticamente as medidas da tabela abaixo.
              </p>
            </div>

            <div>
              <p className="label">Tamanhos disponíveis</p>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set([...DEFAULT_SIZES, ...sizes])).map((s) => {
                  const selected = sizes.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSize(s)}
                      className={cn(
                        "min-w-11 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition",
                        selected ? "border-brand-700 bg-brand-700 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-brand-300",
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex max-w-xs gap-2">
                <input
                  type="text"
                  value={customSize}
                  onChange={(e) => setCustomSize(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomSize();
                    }
                  }}
                  placeholder="Outro tamanho (ex.: 2, 4, 6, BL-P)"
                  className="input py-1.5 text-xs"
                />
                <button type="button" onClick={addCustomSize} className="btn btn-secondary btn-sm">
                  Adicionar
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <p className="label">Tabela de medidas por tamanho (cm)</p>
              <SizeChartEditor
                value={sizeChart}
                onChange={setSizeChart}
                templates={templates}
                onApplySizes={(next) => setSizes(next)}
              />
            </div>
          </section>
        </div>

        {/* COLUNA LATERAL */}
        <div className="space-y-6">
          {/* Status e Visibilidade */}
          <section className="card space-y-3 p-6">
            <h2 className="text-lg font-extrabold">Publicação</h2>
            <Checkbox
              name="active"
              label="Produto ativo"
              description="Visível na vitrine pública do site."
              defaultChecked={product ? product.active : true}
            />
            <Checkbox
              name="featured"
              label="Produto em destaque"
              description="Aparece na seção de mais pedidos da página inicial."
              defaultChecked={product?.featured ?? false}
            />
            <div>
              <label className="label" htmlFor="p-order">Ordem de exibição</label>
              <input id="p-order" name="sort_order" type="number" defaultValue={product?.sort_order ?? 0} className="input" />
              <p className="hint">Menor número aparece primeiro.</p>
            </div>
          </section>

          {/* Preço e Produção */}
          <section className="card space-y-4 p-6">
            <h2 className="text-lg font-extrabold">Preço e produção</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="p-price">Preço (R$)</label>
                <input
                  id="p-price"
                  name="price"
                  type="number"
                  step="0.01"
                  min={0}
                  defaultValue={product?.price ?? ""}
                  className="input"
                  placeholder="Sob consulta"
                />
              </div>
              <div>
                <label className="label" htmlFor="p-price-note">Rótulo do preço</label>
                <input
                  id="p-price-note"
                  name="price_note"
                  defaultValue={product?.price_note ?? "a partir de"}
                  className="input"
                  placeholder="a partir de"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="p-min">Pedido mínimo</label>
                <input id="p-min" name="min_quantity" type="number" min={1} defaultValue={product?.min_quantity ?? 10} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="p-time">Prazo de produção</label>
                <input id="p-time" name="production_time" defaultValue={product?.production_time ?? ""} className="input" placeholder="7 a 10 dias úteis" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="p-fabric">Tecido / Material</label>
              <input id="p-fabric" name="fabric" defaultValue={product?.fabric ?? ""} className="input" placeholder="Ex.: 100% algodão fio 30.1 / Dry Fit UV50+" />
            </div>
          </section>

          {/* Técnicas de personalização */}
          <section className="card space-y-3 p-6">
            <h2 className="text-lg font-extrabold">Personalização</h2>
            <div className="space-y-2">
              {CUSTOMIZATION_OPTIONS.map((opt) => (
                <label key={opt} className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    name="customization"
                    value={opt}
                    defaultChecked={product?.customization.includes(opt)}
                    className="h-4 w-4 rounded accent-brand-700"
                  />
                  {opt}
                </label>
              ))}
            </div>
            <div>
              <label className="label" htmlFor="p-cust-extra">Outras técnicas (separadas por vírgula)</label>
              <input
                id="p-cust-extra"
                name="customization_extra"
                defaultValue={extraCustomizations.join(", ")}
                className="input"
                placeholder="Ex.: Patch emborrachado"
              />
            </div>
          </section>

          {/* Tags */}
          <section className="card space-y-3 p-6">
            <h2 className="text-lg font-extrabold">Tags / Palavras-chave</h2>
            <input
              name="tags"
              defaultValue={product?.tags.join(", ") ?? ""}
              className="input"
              placeholder="pesca, uv50, sublimacao, palmas"
            />
            <p className="hint">Separe por vírgula. Exibidas na página de detalhes.</p>
          </section>
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t border-slate-200 pt-6">
        <Link href={`${prefix}/produtos`} className="btn btn-secondary">Cancelar</Link>
        <SubmitButton>{product ? "Salvar alterações" : "Criar produto"}</SubmitButton>
      </div>
    </form>
  );
}
