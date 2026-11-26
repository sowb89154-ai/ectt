import { Download, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSignedUrl } from "@/lib/media";

export function FileAttachment({
  bucket,
  path,
  name,
}: {
  bucket: "announcements" | "resources";
  path: string;
  name?: string | null;
}) {
  const { data: url, isLoading, isError } = useSignedUrl(bucket, path);
  const label = name || "Pièce jointe";

  if (isLoading)
    return (
      <Button type="button" variant="outline" size="sm" disabled>
        Préparation du fichier…
      </Button>
    );

  if (isError || !url)
    return <p className="text-xs text-destructive">Fichier momentanément indisponible.</p>;

  return (
    <Button asChild variant="outline" size="sm" className="max-w-full">
      <a href={url} target="_blank" rel="noreferrer" download={label}>
        <Paperclip className="size-4 shrink-0" />
        <span className="max-w-56 truncate">{label}</span>
        <Download className="size-4 shrink-0" />
      </a>
    </Button>
  );
}
