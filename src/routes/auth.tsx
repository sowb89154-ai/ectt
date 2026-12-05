import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { AlertTriangle, MailCheck, MailWarning } from "lucide-react";
import logo from "@/assets/ectt_logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Connexion — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Connectez-vous à l'espace membre du English Club Thierry Togola : points, présences, trésorerie et annonces.",
      },
      { property: "og:title", content: "Connexion — ECTT Club Connect" },
      {
        property: "og:description",
        content: "Espace membre du English Club Thierry Togola.",
      },
    ],
  }),
  component: AuthPage,
});

type AuthError = {
  title: string;
  message: string;
  /** Propose la récupération de compte (envoi d'un email de réinitialisation) */
  suggestReset: boolean;
};

function friendlyError(err: unknown, isSignup: boolean): AuthError {
  const raw =
    err && typeof err === "object" && "message" in err
      ? String((err as { message: string }).message)
      : "";
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code: string }).code)
      : "";
  const key = `${code} ${raw}`.toLowerCase();

  if (key.includes("invalid_credentials") || key.includes("invalid login credentials")) {
    return {
      title: "Identifiants incorrects",
      message:
        "L'adresse email ou le mot de passe ne correspond à aucun compte. Vérifiez votre saisie ou récupérez l'accès à votre compte.",
      suggestReset: true,
    };
  }
  if (key.includes("email_not_confirmed")) {
    return {
      title: "Email non confirmé",
      message:
        "Votre compte existe mais l'adresse email n'a pas encore été confirmée. Consultez votre boîte mail (et les spams) puis cliquez sur le lien de confirmation.",
      suggestReset: false,
    };
  }
  if (key.includes("over_email_send_rate_limit") || key.includes("rate limit")) {
    return {
      title: "Trop de tentatives",
      message:
        "Trop d'emails ou de tentatives en peu de temps. Patientez quelques minutes avant de réessayer.",
      suggestReset: false,
    };
  }
  if (key.includes("user_already_exists") || key.includes("already registered")) {
    return {
      title: "Compte déjà existant",
      message:
        "Un compte existe déjà avec cette adresse email. Connectez-vous, ou récupérez l'accès si vous avez oublié le mot de passe.",
      suggestReset: true,
    };
  }
  if (key.includes("weak_password") || key.includes("password")) {
    return {
      title: "Mot de passe trop faible",
      message: "Choisissez un mot de passe d'au moins 6 caractères, difficile à deviner.",
      suggestReset: false,
    };
  }
  if (key.includes("network") || key.includes("fetch")) {
    return {
      title: "Problème de connexion",
      message: "Impossible de joindre le serveur. Vérifiez votre connexion internet puis réessayez.",
      suggestReset: false,
    };
  }
  return {
    title: isSignup ? "Inscription impossible" : "Connexion impossible",
    message:
      "Une erreur inattendue est survenue. Réessayez dans un instant ; si le problème persiste, contactez le bureau du club.",
    suggestReset: false,
  };
}

function AuthPage() {
  const navigate = useNavigate();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [authError, setAuthError] = useState<AuthError | null>(null);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const sendReset = async () => {
    const target = email.trim();
    if (!target) {
      toast.error("Saisissez votre email d'abord");
      return;
    }
    setResetBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(target, {
        redirectTo: window.location.origin,
      });
      if (error) throw error;
      setResetSent(true);
      setAuthError(null);
      toast.success("Email de réinitialisation envoyé");
    } catch (err) {
      setAuthError(friendlyError(err, false));
    } finally {
      setResetBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setAuthError(null);
    setResetSent(false);
    try {
      if (signup) {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { prenom: prenom.trim(), nom: nom.trim() },
          },
        });
        if (error) throw error;
        toast.success("Compte créé. Vérifiez votre boîte mail si demandé.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) navigate({ to: "/" });
    } catch (err) {
      setAuthError(friendlyError(err, signup));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md p-6">
        <div className="flex flex-col items-center text-center">
          <img
            src={logo.url}
            alt="Logo English Club Thierry Togola"
            className="size-20 rounded-full border-2 border-gold object-cover"
          />
          <h1 className="mt-3 text-2xl font-bold">ECTT Club Connect</h1>
          <p className="text-sm text-muted-foreground">
            Let&apos;s move with the world
          </p>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-3 border-t border-border pt-6">
          {signup && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prenom">Prénom</Label>
                <Input id="prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="nom">Nom</Label>
                <Input id="nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setAuthError(null);
              }}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Mot de passe</Label>
            <Input
              id="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setAuthError(null);
              }}
              required
              minLength={6}
            />
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"
            >
              <p className="flex items-center gap-2 font-semibold text-destructive">
                <AlertTriangle className="size-4 shrink-0" />
                {authError.title}
              </p>
              <p className="mt-1 text-muted-foreground">{authError.message}</p>
              {authError.suggestReset && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={resetBusy}
                  onClick={sendReset}
                >
                  <MailWarning className="size-4" />
                  {resetBusy
                    ? "Envoi en cours…"
                    : "Récupérer mon compte par email"}
                </Button>
              )}
            </div>
          )}

          {resetSent && (
            <div className="rounded-md border border-primary/40 bg-primary/10 p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold text-primary">
                <MailCheck className="size-4 shrink-0" />
                Email envoyé
              </p>
              <p className="mt-1 text-muted-foreground">
                Ouvrez le message reçu sur <strong>{email.trim()}</strong> et
                suivez le lien pour définir un nouveau mot de passe. Pensez à
                vérifier les spams.
              </p>
            </div>
          )}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Patientez…" : signup ? "Créer mon compte" : "Se connecter"}
          </Button>
        </form>

        <div className="mt-4 flex flex-col items-center gap-1 text-sm">
          <button
            type="button"
            className="text-primary underline-offset-4 hover:underline"
            onClick={() => {
              setSignup((s) => !s);
              setAuthError(null);
              setResetSent(false);
            }}
          >
            {signup ? "J'ai déjà un compte" : "Créer un compte"}
          </button>
          {!signup && (
            <button
              type="button"
              className="text-muted-foreground underline-offset-4 hover:underline disabled:opacity-50"
              disabled={resetBusy}
              onClick={sendReset}
            >
              Mot de passe oublié ?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
