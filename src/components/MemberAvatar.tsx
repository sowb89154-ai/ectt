import { useSignedUrl } from "@/lib/media";
import { cn } from "@/lib/utils";

export function MemberAvatar({
  photoUrl,
  name,
  className,
}: {
  photoUrl?: string | null | undefined;
  name?: string | null | undefined;
  className?: string | undefined;
}) {
  const { data: url } = useSignedUrl("avatars", photoUrl);
  const initial = (name ?? "M").trim().charAt(0).toUpperCase() || "M";

  return url ? (
    <img
      src={url}
      alt={`Photo de ${name ?? "membre"}`}
      className={cn("size-10 shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-accent-foreground",
        className,
      )}
    >
      {initial}
    </span>
  );
}
