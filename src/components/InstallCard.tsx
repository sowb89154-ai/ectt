import { useEffect, useState } from "react";
import { Download, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useInstallPrompt } from "@/lib/pwa";

export function InstallCard() {
  const { canInstall, installed, install } = useInstallPrompt();
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent;
    setIsIOS(/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document));
  }, []);

  return (
    <section className="surface-card space-y-3 p-4">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Smartphone className="size-5 text-primary" /> Installer l'application
      </h2>

      {installed ? (
        <p className="text-sm text-muted-foreground">
          ECTT Club Connect est déjà installée sur cet appareil. Ouvrez-la depuis votre
          écran d'accueil.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Ajoutez ECTT Club Connect à votre écran d'accueil pour l'ouvrir comme une
            application, en plein écran.
          </p>

          {canInstall && (
            <Button onClick={install}>
              <Download className="size-4" /> Installer maintenant
            </Button>
          )}

          <div className="space-y-2 text-xs text-muted-foreground">
            {isIOS ? (
              <p className="flex items-start gap-2">
                <Share className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">iPhone / iPad (Safari)</strong> :
                  touchez le bouton Partager, puis « Sur l'écran d'accueil » et enfin
                  « Ajouter ».
                </span>
              </p>
            ) : (
              <p className="flex items-start gap-2">
                <Download className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <strong className="text-foreground">Android (Chrome)</strong> : menu ⋮
                  du navigateur, puis « Installer l'application » ou « Ajouter à l'écran
                  d'accueil ».
                </span>
              </p>
            )}
            <p>
              {isIOS
                ? "Sur Android : menu ⋮ de Chrome, puis « Installer l'application »."
                : "Sur iPhone / iPad : ouvrez le site dans Safari, bouton Partager, puis « Sur l'écran d'accueil »."}
            </p>
          </div>
        </>
      )}
    </section>
  );
}
