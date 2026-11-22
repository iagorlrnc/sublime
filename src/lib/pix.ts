/**
 * PIX "copia e cola" / QR Code estático com valor (BR Code), conforme o
 * Manual de Padrões para Iniciação do PIX do Banco Central (formato EMV® QRCPS-MPM).
 * Funciona com qualquer banco, sem gateway e sem taxa: o dinheiro cai direto na chave da empresa.
 */

export interface PixInput {
  key: string;
  name: string;
  city: string;
  amount?: number | null;
  /** identificador da cobrança (até 25 caracteres A-Z, 0-9) */
  txid?: string | null;
  description?: string | null;
}

/** Remove acentos e caracteres fora do conjunto aceito pelos bancos. */
function sanitize(value: string, max: number) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 $%*+\-./:@]/g, "")
    .trim()
    .slice(0, max);
}

function field(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), exigido no campo 63. */
export function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Normaliza a chave: telefone vira +55..., CPF/CNPJ só números, e-mail em minúsculas, aleatória mantida. */
export function normalizePixKey(raw: string) {
  const key = raw.trim();
  if (key.includes("@")) return key.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) return key.toLowerCase();
  const digits = key.replace(/\D/g, "");
  if (key.startsWith("+")) return `+${digits}`;
  // 11 dígitos começando com DDD + 9 → celular; CPF também tem 11 dígitos, por isso só trata como
  // telefone quando escrito com "+" ou com 13 dígitos (55 + DDD + número)
  if (digits.length === 13 && digits.startsWith("55")) return `+${digits}`;
  return digits || key;
}

export function sanitizeTxid(value: string | null | undefined) {
  const t = (value ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25);
  return t || "***";
}

export function buildPixPayload(p: PixInput): string {
  const key = normalizePixKey(p.key);
  if (!key) throw new Error("Chave PIX não informada.");
  const name = sanitize(p.name, 25) || "RECEBEDOR";
  const city = sanitize(p.city, 15) || "BRASIL";
  const description = p.description ? sanitize(p.description, 40) : "";

  const account = field("00", "br.gov.bcb.pix") + field("01", key) + (description ? field("02", description) : "");
  if (account.length > 99) throw new Error("Chave PIX + descrição longas demais.");

  let payload =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    (p.amount && p.amount > 0 ? field("54", p.amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", name) +
    field("60", city) +
    field("62", field("05", sanitizeTxid(p.txid)));

  payload += "6304";
  return payload + crc16(payload);
}
