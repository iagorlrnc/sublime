/** Validação dos IDs de Google Analytics 4 e Meta Pixel (vão dentro de scripts inline). Servidor e navegador. */
export const validGaId = (id?: string | null) => (id && /^G-[A-Z0-9]+$/i.test(id) ? id : undefined);
export const validPixelId = (id?: string | null) => (id && /^\d{5,20}$/.test(id) ? id : undefined);
