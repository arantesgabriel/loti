"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Bookmark, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { loginDestination } from "@/lib/auth/redirect";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { PendingLabel } from "@/components/ui/loading";
import { LoginStoriesCarousel } from "@/components/login/login-stories-carousel";
import "./login.css";
export default function Login() {
  const router = useRouter();
  const { register, handleSubmit, formState: { isSubmitting } } = useForm<{ email: string; password: string }>();
  const [navigating, startNavigation] = useTransition();
  const submitting = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reason") !== "session-expired") return;
    const timer = window.setTimeout(() => setNotice("Sua sessão expirou. Entre novamente para continuar."), 0);
    return () => window.clearTimeout(timer);
  }, []);
  async function login(values: { email: string; password: string }) {
    setError("");
    try {
      const result = await authClient.signIn.email(values);
      if (result.error) { setError(result.error.status === 429 ? "Muitas tentativas. Aguarde um pouco e tente novamente." : "Email ou senha incorretos."); return; }
      const destination = loginDestination(new URLSearchParams(window.location.search).get("returnTo"));
      startNavigation(() => { router.replace(destination); router.refresh(); });
    }
    catch { setError("Não foi possível conectar. Tente novamente."); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || navigating) return;
    submitting.current = true;
    try {
      await handleSubmit(login)(event);
    } finally {
      submitting.current = false;
    }
  }
  const pending = isSubmitting || navigating;
  return <main className="login-page">
    <div className="login-layout">
      <section className="login-auth-pane" aria-labelledby="login-title">
        <div className="login-auth-content">
          <div className="login-brand"><Bookmark size={30} fill="currentColor" strokeWidth={0} aria-hidden="true"/><span>Loti</span></div>
          <div className="login-auth-intro">
            <h1 id="login-title">Bom ter você aqui.</h1>
            <p className="login-subtitle muted">Seus favoritos. A compra de todo mundo.</p>
          </div>
          {notice && <p className="login-session-notice" role="status">{notice}</p>}
          <form onSubmit={submit} aria-busy={pending}>
            <div className="login-field">
              <label htmlFor="login-email">Email</label>
              <input id="login-email" type="email" autoComplete="email" placeholder="seu@email.com" required {...register("email")} />
            </div>
            <div className="login-field login-password-field">
              <div className="login-password-heading"><label htmlFor="login-password">Senha</label></div>
              <div className="login-password-control">
                <input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Digite sua senha" required {...register("password")} />
                <button className="login-password-toggle" type="button" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              <Link className="login-forgot-password" href="/forgot-password">Esqueceu a senha?</Link>
            </div>
            {error && <p className="error" role="alert">{error}</p>}
            <Button type="submit" aria-busy={pending} disabled={pending}><PendingLabel pending={pending} label="Entrando…">Entrar</PendingLabel></Button>
          </form>
          <p className="login-note muted"><LockKeyhole size={14} aria-hidden="true"/><span>Crie seu espaço pessoal ou entre com o convite do grupo.</span></p>
          <p className="signup-switch muted">Ainda não tem uma conta? <Link href="/signup">Criar conta</Link></p>
        </div>
      </section>
      <LoginStoriesCarousel submitting={isSubmitting} />
    </div>
  </main>;
}
