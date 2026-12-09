import { useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useAcceptSquadInvite, useInviteInfo } from "@/hooks/useSquadTeam";
import { setReturnTo } from "@/lib/returnTo";

/** Entrada pelo link de convite do squad. Conta é obrigatória; o convite só é consumido depois do clique em "Entrar no squad". */
export default function SquadInvite() {
  const { token = "" } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const info = useInviteInfo(token, !!user);
  const accept = useAcceptSquadInvite();
  const savedReturn = useRef(false);

  useEffect(() => {
    if (loading || user || savedReturn.current) return;
    savedReturn.current = true;
    setReturnTo(`/squads/convite/${token}`);
  }, [loading, user, token]);

  const enter = () => accept.mutate(token, {
    onSuccess: (r) => navigate(r.role === "owner" ? `/squads/${r.squadId}` : `/squads/compartilhado/${r.squadId}`, { replace: true }),
  });

  const roleText = info.data?.role === "editor" ? "editor (acompanha e, nas próximas etapas, participa)" : "leitor (só acompanha)";
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0b1f1d] px-4 text-white">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300"><Users className="h-6 w-6" /></div>
        <h1 className="text-lg font-semibold">Convite para um squad de agentes</h1>
        {loading || (user && info.isLoading) ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin" aria-label="Carregando" />
        ) : !user ? (
          <>
            <p className="text-sm text-white/70">Para entrar, acesse sua conta do Posologia ou crie uma. Depois você volta direto para este convite.</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild><Link to="/login">Entrar</Link></Button>
              <Button asChild variant="outline" className="border-white/20 bg-transparent"><Link to="/signup">Criar conta</Link></Button>
            </div>
          </>
        ) : info.isError ? (
          <>
            <p role="alert" className="text-sm text-red-300">{(info.error as Error).message}</p>
            <Button asChild variant="outline" className="border-white/20 bg-transparent"><Link to="/agentes">Ir para o início</Link></Button>
          </>
        ) : info.data ? (
          <>
            <p className="text-sm text-white/80"><strong>{info.data.ownerName}</strong> convidou você para o squad <strong>{info.data.squadName}</strong> como {roleText}.</p>
            {info.data.health && (
              <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-left text-xs text-amber-200">
                Este squad trata de saúde. O dono declarou que o conteúdo é anonimizado e que você tem autorização para vê-lo. Use as informações só para o fim do squad.
              </p>
            )}
            <p className="text-xs text-white/50">O dono paga o uso dos agentes. Você vê o squad dele, nunca os outros squads dele nem as chaves.</p>
            {accept.isError && <p role="alert" className="text-sm text-red-300">{(accept.error as Error).message}</p>}
            <Button onClick={enter} disabled={accept.isPending} className="gap-2">
              {accept.isPending && <Loader2 className="h-4 w-4 animate-spin" />} {info.data.isOwner ? "Abrir meu squad" : "Entrar no squad"}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
