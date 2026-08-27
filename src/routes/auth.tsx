import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import logo from "@/assets/ectt_logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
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

function AuthPage() {
  const navigate = useNavigate();
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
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
      toast.error(err instanceof Error ? err.message : "Une erreur est survenue");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hero-gradient flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md surface-card p-6">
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

        <form onSubmit={submit} className="mt-6 space-y-3">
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
              onChange={(e) => setEmail(e.target.value)}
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
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Patientez…" : signup ? "Créer mon compte" : "Se connecter"}
          </Button>
        </form>

        <div className="mt-4 flex flex-col items-center gap-1 text-sm">
          <button
            type="button"
            className="text-primary underline-offset-4 hover:underline"
            onClick={() => setSignup((s) => !s)}
          >
            {signup ? "J'ai déjà un compte" : "Créer un compte"}
          </button>
          {!signup && (
            <button
              type="button"
              className="text-muted-foreground underline-offset-4 hover:underline"
              onClick={async () => {
                if (!email.trim()) {
                  toast.error("Saisissez votre email d'abord");
                  return;
                }
                const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
                  redirectTo: window.location.origin,
                });
                if (error) toast.error(error.message);
                else toast.success("Email de réinitialisation envoyé");
              }}
            >
              Mot de passe oublié ?
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
