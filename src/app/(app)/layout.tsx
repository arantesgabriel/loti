import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { createServices, serializeData } from "@/lib/domain/services";
import { DomainError } from "@/lib/domain/errors";
import { WorkspaceProvider } from "@/components/workspace-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ActivationPendingScreen } from "@/components/activation-pending-screen";
import { activationState } from "@/lib/auth/activation";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import { AppLoading } from "@/components/ui/loading";
export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let user;
  let activationPending;
  try {
    user = await requireUser({ allowPendingActivation: true });
    activationPending = (await activationState(db, user.id)).pending;
  } catch (e) {
    return accessFailure(e);
  }
  if (activationPending) return <ActivationPendingScreen email={user.email}/>;
  return <Suspense fallback={<AppLoading/>}><WorkspaceLayout userId={user.id}>{children}</WorkspaceLayout></Suspense>;
}

async function WorkspaceLayout({ userId, children }: { userId: string; children: React.ReactNode }) {
  let data;
  try {
    data = serializeData(await createServices(db, userId).getData());
  } catch (e) {
    return accessFailure(e);
  }
  return <WorkspaceProvider key={data.currentUser.id} initialData={data}><OnboardingProvider><AppShell>{children}</AppShell></OnboardingProvider></WorkspaceProvider>;
}

function accessFailure(error: unknown) {
  if (!(error instanceof DomainError)) throw error;
  if (error.status === 401) redirect("/login");
  if (error.code === "SESSION_UNAVAILABLE") return <main className="empty-state"><h1>Não foi possível carregar o Loti</h1><p>Não conseguimos verificar sua sessão agora. Tente novamente em instantes.</p><form action="/" method="get"><button className="btn btn-primary" type="submit">Tentar novamente</button></form></main>;
  if (error.code === "NO_WORKSPACE_AVAILABLE") return <main className="empty-state"><h1>Nenhum espaço disponível</h1><p>Sua conta ainda não tem um espaço pessoal ou compartilhado para acessar.</p><a href="/login">Voltar ao login</a></main>;
  if (error.status === 403) return <main className="empty-state"><h1>Acesso restrito</h1><p>Peça ao responsável pelo grupo para adicionar sua conta ao espaço.</p><a href="/login">Voltar ao login</a></main>;
  throw error;
}
