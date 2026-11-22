"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, Loader2, ShieldCheck, UserPlus } from "lucide-react";
import { createStaffUser, deleteStaffUser, updateUserRole } from "@/app/admin/actions/users";
import { ConfirmButton, FormMessage, SubmitButton } from "@/components/admin/ui";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from "@/lib/password";
import type { ActionResult, Profile, Role } from "@/lib/types";
import { formatDate } from "@/lib/utils";

interface Props {
  profiles: Profile[];
  currentUserId: string;
  hasServiceKey: boolean;
}

export function UsersManager({ profiles, currentUserId, hasServiceKey }: Props) {
  const [state, action] = useActionState<ActionResult | null, FormData>(createStaffUser, null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.5fr]">
      <div className="card h-fit space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <UserPlus className="h-5 w-5 text-brand-700" /> Novo usuário
        </h2>
        {!hasServiceKey ? (
          <div className="flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-800 ring-1 ring-amber-200">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Service Role Key não configurada</p>
              <p className="mt-1 text-xs">
                Para criar ou excluir contas diretamente aqui, defina <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> no servidor.
                Você ainda pode criar contas no painel do Supabase (Authentication &gt; Users) e ajustar as permissões ao lado.
              </p>
            </div>
          </div>
        ) : (
          <form action={action} className="space-y-4">
            <FormMessage state={state} />
            <div>
              <label className="label" htmlFor="u-name">Nome completo</label>
              <input id="u-name" name="full_name" required className="input" placeholder="Ex.: Maria Silva" />
            </div>
            <div>
              <label className="label" htmlFor="u-email">E-mail *</label>
              <input id="u-email" name="email" type="email" required className="input" placeholder="equipe@uniformes.com.br" />
            </div>
            <div>
              <label className="label" htmlFor="u-pass">Senha inicial *</label>
              <input id="u-pass" name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} className="input" placeholder={PASSWORD_HINT} />
            </div>
            <div>
              <label className="label" htmlFor="u-role">Permissão</label>
              <select id="u-role" name="role" defaultValue="editor" className="input">
                <option value="editor">Editor (catálogo, orçamentos e conteúdo)</option>
                <option value="admin">Administrador (acesso total)</option>
              </select>
            </div>
            <SubmitButton className="w-full" pendingText="Criando...">Criar usuário</SubmitButton>
          </form>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <ShieldCheck className="h-5 w-5 text-brand-700" /> Contas cadastradas ({profiles.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Permissão</th>
                <th>Criado em</th>
                <th className="w-16 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((p) => {
                const isSelf = p.id === currentUserId;
                return (
                  <tr key={p.id}>
                    <td>
                      <p className="font-semibold text-slate-900">
                        {p.full_name || "Sem nome"} {isSelf && <span className="ml-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">Você</span>}
                      </p>
                      <p className="text-xs text-slate-500">{p.email}</p>
                    </td>
                    <td>
                      <div className="inline-flex items-center gap-2">
                        <select
                          defaultValue={p.role}
                          disabled={isSelf || updatingId === p.id}
                          onChange={async (e) => {
                            const role = e.target.value as Role;
                            setUpdatingId(p.id);
                            const res = await updateUserRole(p.id, role);
                            setUpdatingId(null);
                            if (!res.ok) window.alert(res.error);
                          }}
                          className="input py-1.5 text-xs"
                          aria-label={`Permissão de ${p.email}`}
                        >
                          <option value="admin">Administrador</option>
                          <option value="editor">Editor</option>
                          <option value="none">Sem acesso</option>
                        </select>
                        {updatingId === p.id && <Loader2 className="h-4 w-4 animate-spin text-brand-600" />}
                      </div>
                    </td>
                    <td className="text-xs text-slate-500">{formatDate(p.created_at)}</td>
                    <td className="text-right">
                      {!isSelf && hasServiceKey && (
                        <ConfirmButton
                          message={`Excluir permanentemente a conta ${p.email}?`}
                          action={() => deleteStaffUser(p.id)}
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
