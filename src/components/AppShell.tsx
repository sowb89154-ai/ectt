import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Wallet,
  Megaphone,
  Vote,
  ShieldCheck,
  LogOut,
  BookOpen,
  CalendarCheck,
  MessagesSquare,
  Crown,
  Moon,
  Sun,
  Sparkles,
  UserRound,
  Download,
  Layers,
  Menu,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import logo from "@/assets/ectt_logo.png.asset.json";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { usePermissions } from "@/lib/ectt";
import { useInstallPrompt } from "@/lib/pwa";
import { NotificationsBell } from "@/components/NotificationsBell";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const perms = usePermissions();
  const { canInstall, install } = useInstallPrompt();
  const [dark, setDark] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("ectt-theme");
    const isDark = stored === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("ectt-theme", next ? "dark" : "light");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  const nav = [
    { to: "/", label: "Accueil", icon: LayoutDashboard, show: true },
    { to: "/stories", label: "Stories", icon: Sparkles, show: true },
    { to: "/membres", label: "Membres", icon: Users, show: true },
    { to: "/poles", label: "Pôles", icon: Layers, show: true },
    { to: "/seances", label: "Séances", icon: CalendarCheck, show: true },
    { to: "/ressources", label: "Ressources", icon: BookOpen, show: true },
    { to: "/annonces", label: "Annonces", icon: Megaphone, show: true },
    { to: "/messagerie", label: "Messages", icon: MessagesSquare, show: true },
    { to: "/elections", label: "Élections", icon: Vote, show: true },
    { to: "/bureau", label: "Bureau", icon: Crown, show: perms.isBoard },
    { to: "/finances", label: "Trésorerie", icon: Wallet, show: perms.canViewFinance },
  ].filter((i) => i.show);

  const mobileNav = nav.slice(0, 4);

  return (
    <div className="min-h-screen bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="hero-gradient sticky top-0 z-30 text-primary-foreground pt-[env(safe-area-inset-top)]">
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
          {canInstall && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Télécharger l'application"
              title="Télécharger l'application"
              className="hidden text-gold hover:bg-white/10 md:inline-flex"
              onClick={install}
            >
              <Download className="size-5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Changer de thème"
            className="hidden text-primary-foreground hover:bg-white/10 md:inline-flex"
            onClick={toggleTheme}
          >
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </Button>
          <NotificationsBell userId={perms.userId} />
          <Button asChild variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/10">
            <Link to="/profil" aria-label="Mon profil">
              <UserRound className="size-5" />
            </Link>
          </Button>
          {perms.isPresident && (
            <Button asChild variant="ghost" size="icon" className="hidden md:inline-flex text-primary-foreground hover:bg-white/10">
              <Link to="/admin" aria-label="Administration">
                <ShieldCheck className="size-5" />
              </Link>
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Se déconnecter"
                className="text-primary-foreground hover:bg-white/10"
              >
                <LogOut className="size-5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Se déconnecter ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Vous devrez saisir à nouveau votre email et votre mot de passe pour accéder à votre espace membre.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={signOut}>Se déconnecter</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>

        <nav className="mx-auto hidden max-w-5xl flex-wrap gap-1 px-4 pb-2 md:flex">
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

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-5xl">
          {mobileNav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="flex flex-1 flex-col items-center gap-1 min-h-14 justify-center py-2 text-xs text-muted-foreground"
              activeProps={{ className: "text-primary font-semibold" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              <item.icon className="size-5" />
              {item.label}
            </Link>
          ))}
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2 text-xs text-muted-foreground"
              >
                <Menu className="size-5" />
                Plus
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <div className="grid grid-cols-3 gap-2 px-4">
                {[
                  ...nav,
                  { to: "/profil", label: "Profil", icon: UserRound, show: true },
                  ...(perms.isPresident
                    ? [{ to: "/admin", label: "Admin", icon: ShieldCheck, show: true }]
                    : []),
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl bg-muted p-2 text-center text-xs"
                    activeProps={{ className: "ring-2 ring-primary font-semibold" }}
                    activeOptions={{ exact: item.to === "/" }}
                  >
                    <item.icon className="size-6 text-primary" />
                    {item.label}
                  </Link>
                ))}
              </div>
              <div className="mt-4 grid gap-2 px-4">
                <Button variant="outline" className="h-12 justify-start" onClick={toggleTheme}>
                  {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
                  {dark ? "Mode clair" : "Mode sombre"}
                </Button>
                {canInstall && (
                  <Button variant="outline" className="h-12 justify-start" onClick={install}>
                    <Download className="size-5" /> Installer l&apos;application
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </div>
  );
}
