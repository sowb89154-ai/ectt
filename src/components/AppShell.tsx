import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Wallet,
  Megaphone,
  Vote,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import logo from "@/assets/ectt_logo.jpg.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const nav = [
  { to: "/", label: "Accueil", icon: LayoutDashboard },
  { to: "/membres", label: "Membres", icon: Users },
  { to: "/finances", label: "Trésorerie", icon: Wallet },
  { to: "/annonces", label: "Annonces", icon: Megaphone },
  { to: "/elections", label: "Élections", icon: Vote },
] as const;

export function AppShell({
  children,
  isAdmin,
}: {
  children: ReactNode;
  isAdmin?: boolean;
}) {
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-0">
      <header className="hero-gradient sticky top-0 z-30 text-primary-foreground">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <img
            src={logo.url}
            alt="Logo English Club Thierry Togola"
            className="h-10 w-10 rounded-full border border-gold/60 object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-semibold">
              ECTT Club Connect
            </p>
            <p className="truncate text-xs opacity-80">
              Let&apos;s move with the world
            </p>
          </div>
          {isAdmin && (
            <Button asChild variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/10">
              <Link to="/admin" aria-label="Administration">
                <ShieldCheck className="size-5" />
              </Link>
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Se déconnecter"
            className="text-primary-foreground hover:bg-white/10"
            onClick={signOut}
          >
            <LogOut className="size-5" />
          </Button>
        </div>

        <nav className="mx-auto hidden max-w-5xl gap-1 px-4 pb-2 md:flex">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-full px-4 py-1.5 text-sm opacity-80 transition hover:bg-white/10"
              activeProps={{ className: "bg-white/15 opacity-100 font-semibold" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-6">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-5xl">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-muted-foreground"
              activeProps={{ className: "text-primary font-semibold" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              <item.icon className="size-5" />
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
