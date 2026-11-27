import { useState } from "react";
import { Download, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

/** Télécharge le fichier au clic, en revérifiant les droits à chaque fois (aucun lien réutilisable). */
export function FileAttachment({
  bucket,
  path,
  name,
}: {
  bucket: "announcements" | "resources";
  path: string;
  name?: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const label = name || "Pièce jointe";

  const open = async () => {
    setBusy(true);
    const { data, error } = await supabase.storage
      .from(bucket)
      .download(`${path}?t=${Date.now()}`);
    setBusy(false);
    if (error || !data) {
      toast.error("Fichier momentanément indisponible.");
      return;
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = label;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <Button type="button" variant="outline" size="sm" className="max-w-full" disabled={busy} onClick={open}>
      <Paperclip className="size-4 shrink-0" />
      <span className="max-w-56 truncate">{busy ? "Préparation du fichier…" : label}</span>
      <Download className="size-4 shrink-0" />
    </Button>
  );
}
