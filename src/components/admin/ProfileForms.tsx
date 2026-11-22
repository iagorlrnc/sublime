"use client";

import { useActionState } from "react";
import { KeyRound, User } from "lucide-react";
import { updateOwnPassword, updateOwnProfile } from "@/app/admin/actions/users";
import { FormMessage, SubmitButton } from "@/components/admin/ui";
import { PASSWORD_HINT, PASSWORD_MIN_LENGTH } from "@/lib/password";
import type { ActionResult } from "@/lib/types";

export function ProfileForms({ fullName, email, role }: { fullName: string; email: string; role: string }) {
  const [profileState, profileAction] = useActionState<ActionResult | null, FormData>(updateOwnProfile, null);
  const [passState, passAction] = useActionState<ActionResult | null, FormData>(updateOwnPassword, null);

  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
      <form action={profileAction} className="card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <User className="h-5 w-5 text-brand-700" /> Meus dados
        </h2>
        <FormMessage state={profileState} />
        <div>
          <label className="label" htmlFor="pr-name">Nome completo</label>
          <input id="pr-name" name="full_name" required defaultValue={fullName} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="pr-email">E-mail</label>
          <input id="pr-email" value={email} disabled className="input" />
        </div>
        <div>
          <label className="label" htmlFor="pr-role">Permissão</label>
          <input id="pr-role" value={role === "admin" ? "Administrador" : "Editor"} disabled className="input" />
        </div>
        <SubmitButton className="w-full">Atualizar dados</SubmitButton>
      </form>

      <form action={passAction} className="card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <KeyRound className="h-5 w-5 text-brand-700" /> Alterar senha
        </h2>
        <FormMessage state={passState} />
        <div>
          <label className="label" htmlFor="pw-new">Nova senha</label>
          <input id="pw-new" name="password" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" className="input" placeholder={PASSWORD_HINT} />
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">Confirmar nova senha</label>
          <input id="pw-confirm" name="confirm" type="password" required minLength={PASSWORD_MIN_LENGTH} autoComplete="new-password" className="input" placeholder="Repita a nova senha" />
        </div>
        <SubmitButton className="w-full" pendingText="Alterando...">Alterar senha</SubmitButton>
      </form>
    </div>
  );
}
