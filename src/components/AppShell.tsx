import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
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
  CirclePlay,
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
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const messaging = pathname === "/messagerie";
  const perms = usePermissions();
  const { canInstall, install } = useInstallPrompt();
  const [dark, setDark] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("ectt-theme");
    const isDark = stored !== "light";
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
    { to: "/stories", label: "Stories", icon: CirclePlay, show: true },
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

  const mobileNav = nav.filter((item) => ["/", "/stories", "/messagerie", "/membres"].includes(item.to));

  return (
    <div className={cn("app-frame min-h-screen bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0", messaging && "pb-0")}>
      <aside className="app-sidebar hidden md:flex">
        <Link to="/" className="flex items-center gap-3 px-5 py-7">
          <img src={logo.url} alt="ECTT" className="size-12 rounded-full object-cover" />
          <div><p className="font-display text-xl font-semibold">ECTT</p><p className="text-xs text-sidebar-foreground/65">Club Connect</p></div>
        </Link>
        <div className="mx-5 mb-4 border-t border-sidebar-foreground/15" />
        <nav aria-label="Navigation principale" className="flex-1 space-y-1 overflow-y-auto px-3">
          {nav.map((item) => <Button key={item.to} asChild variant="ghost" className="h-11 w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-active hover:text-sidebar-foreground"><Link to={item.to} activeProps={{ className: "bg-sidebar-active text-sidebar-foreground font-semibold" }} activeOptions={{ exact: item.to === "/" }}><item.icon className="mr-1 size-5" />{item.label}</Link></Button>)}
        </nav>
        <p className="px-5 py-6 text-xs leading-relaxed text-sidebar-foreground/50">English Club<br />Thierry Togola</p>
      </aside>
      <header className={cn("app-topbar sticky top-0 z-30 border-b border-border bg-background/95 text-foreground pt-[env(safe-area-inset-top)] backdrop-blur", messaging && "hidden md:block")}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 md:px-8">
          <img
            src={logo.url}
            alt="Logo English Club Thierry Togola"
            className="h-10 w-10 shrink-0 rounded-full border border-gold/60 object-cover md:hidden"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold leading-tight">
              <span className="md:hidden">ECTT</span><span className="hidden md:inline">ECTT Club Connect</span>
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="md:hidden">Club Connect</span>
              <span className="hidden md:inline">{perms.profile?.prenom} {perms.profile?.nom}</span>
            </p>
          </div>
          {canInstall && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Télécharger l'application"
              title="Télécharger l'application"
              className="hidden text-muted-foreground md:inline-flex"
              onClick={install}
            >
              <Download className="size-5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Changer de thème"
            className="hidden text-muted-foreground md:inline-flex"
            title={dark ? "Mode clair" : "Mode sombre"}
            onClick={toggleTheme}
          >
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </Button>
          <NotificationsBell userId={perms.userId} />
          <Button asChild variant="ghost" size="icon" className="text-muted-foreground" title="Mon profil">
            <Link to="/profil" aria-label="Mon profil">
              <UserRound className="size-5" />
            </Link>
          </Button>
          {perms.isPresident && (
            <Button asChild variant="ghost" size="icon" className="hidden md:inline-flex text-muted-foreground" title="Administration">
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
                className="text-muted-foreground"
                title="Se déconnecter"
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

      </header>

      <main className={cn("app-main px-4 py-6 md:px-8 md:py-10", messaging && "px-0 py-0 md:px-8 md:py-10")}>
        <div className={cn("mx-auto max-w-6xl", messaging && "max-w-none md:max-w-6xl")}>{children}</div>
      </main>

      <nav aria-label="Navigation mobile" className={cn("fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden", messaging && "hidden")}>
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
              <Button
                variant="ghost"
                type="button"
                className="flex h-auto min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-none py-2 text-xs text-muted-foreground"
              >
                <Menu className="size-5" />
                Plus
              </Button>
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
                    className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-md p-2 text-center text-xs hover:bg-muted"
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
