import { useCallback, useEffect, useState } from "react";
import { Loader2, Mail, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeInviteEmail } from "./brandSharing";

/**
 * PESSOAS COM ACESSO À MARCA
 *
 * Visível apenas para quem criou a marca. O convite é por e-mail: quem já tem
 * conta recebe o acesso na hora; quem ainda não tem informa, uma vez, o código
 * mostrado aqui logo depois de criar a conta (um e-mail igual não basta).
 */

type Member = {
  id: string;
  email: string;
  user_id: string | null;
  created_at: string;
  revoked_at: string | null;
};

const BrandMembersCard = ({ brandId }: { brandId: string }) => {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [codes, setCodes] = useState<Record<string, { code: string; locked: boolean }>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_brand_members")
      .select("id, email, user_id, created_at, revoked_at")
      .eq("brand_id", brandId)
      .order("created_at", { ascending: true });
    if (error) console.error("[studio-pro] brand members", error);
    setMembers((data as Member[]) ?? []);
    const { data: codeRows } = await supabase.rpc("get_studio_member_claim_codes", { p_brand_id: brandId });
    setCodes(Object.fromEntries(((codeRows as { member_id: string; code: string; locked: boolean }[]) ?? []).map((c) => [c.member_id, c])));
    setLoading(false);
  }, [brandId]);

  useEffect(() => {
    void load();
  }, [load]);

  const invite = async () => {
    const mail = normalizeInviteEmail(email);
    if (!mail) {
      toast.error("Digite um e-mail válido.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("studio_brand_members")
      .upsert(
        { brand_id: brandId, email: mail, revoked_at: null },
        { onConflict: "brand_id,email" },
      );
    setSaving(false);
    if (error) {
      console.error("[studio-pro] invite brand member", error);
      toast.error("Não foi possível dar acesso a este e-mail.");
      return;
    }
    setEmail("");
    toast.success("Acesso liberado. Se a pessoa ainda não tem conta, envie a ela o código mostrado na lista.");
    await load();
  };

  const newCode = async (id: string) => {
    const { error } = await supabase.rpc("regenerate_benefit_code", { p_kind: "studio_brand", p_grant_id: id });
    if (error) toast.error("Não foi possível gerar um novo código.");
    await load();
  };

  const revoke = async (id: string) => {
    const { error } = await supabase.from("studio_brand_members").delete().eq("id", id);
    if (error) {
      toast.error("Não foi possível remover o acesso.");
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== id));
    toast.success("Acesso removido.");
  };

  const active = members.filter((m) => !m.revoked_at);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Users className="h-4 w-4" />
        Pessoas com acesso ({active.length})
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> carregando…
        </div>
      ) : active.length === 0 ? (
        <p className="rounded-2xl border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          Só você tem acesso a esta marca. Convide alguém pelo e-mail da conta Aliv.iA dessa pessoa: ela
          poderá criar, editar e baixar as artes desta marca — sem ver suas outras marcas.
        </p>
      ) : (
        <ul className="space-y-2">
          {active.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm">{m.email}</p>
                <p className="text-[11px] text-muted-foreground">
                  {m.user_id ? "acesso ativo" : "aguardando o primeiro acesso"} · desde{" "}
                  {new Date(m.created_at).toLocaleDateString("pt-BR")}
                </p>
                {!m.user_id && codes[m.id] && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {codes[m.id].locked ? (
                      <>
                        Código bloqueado por tentativas erradas.{" "}
                        <button type="button" className="text-primary underline-offset-2 hover:underline" onClick={() => newCode(m.id)}>
                          Gerar novo código
                        </button>
                      </>
                    ) : (
                      <>
                        Código de ativação:{" "}
                        <button
                          type="button"
                          className="rounded-md border border-primary/40 bg-primary/5 px-1.5 py-0.5 font-mono text-xs tracking-widest text-primary"
                          aria-label={`Copiar código de ${m.email}`}
                          onClick={() => {
                            void navigator.clipboard?.writeText(codes[m.id].code);
                            toast.success("Código copiado.");
                          }}
                        >
                          {codes[m.id].code}
                        </button>{" "}
                        — envie à pessoa; será pedido uma vez após ela criar a conta.
                      </>
                    )}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover acesso de ${m.email}`}
                onClick={() => revoke(m.id)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <div>
          <Label htmlFor="brand-member-email" className="text-[11px]">
            E-mail de quem vai compartilhar a marca
          </Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="brand-member-email"
              type="email"
              className="pl-9"
              placeholder="pessoa@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void invite();
              }}
            />
          </div>
        </div>
        <Button onClick={invite} disabled={saving || !email.trim()} className="rounded-full">
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <UserPlus className="mr-1.5 h-4 w-4" />}
          Dar acesso
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        A pessoa convidada faz tudo dentro desta marca. Excluir a marca e gerenciar acessos continuam só
        com você, e as gerações contam na sua cota.
      </p>
    </div>
  );
};

export default BrandMembersCard;
