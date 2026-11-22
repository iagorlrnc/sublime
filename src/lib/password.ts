/** Política de senha do painel (contas com acesso a dados de clientes). */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN_LENGTH} caracteres, com letras e números`;

const COMMON = ["1234567890", "0123456789", "senha12345", "password12", "qwertyuiop", "abcdefghij", "63uniformes"];

/** Retorna a mensagem de erro, ou null quando a senha é aceita. */
export function validatePassword(password: string, email?: string | null): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `A senha deve ter no mínimo ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (password.length > 72) return "A senha deve ter no máximo 72 caracteres.";
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return "A senha deve conter letras e números.";
  if (/^(.)\1+$/.test(password)) return "A senha não pode ser um único caractere repetido.";
  const lower = password.toLowerCase();
  if (COMMON.some((c) => lower.includes(c))) return "Essa senha é muito comum. Escolha outra.";
  const user = email?.split("@")[0]?.toLowerCase();
  if (user && user.length >= 4 && lower.includes(user)) return "A senha não pode conter o seu e-mail.";
  return null;
}
