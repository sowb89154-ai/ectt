import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Crée une URL signée (1h) pour un fichier d'un bucket privé. */
export function useSignedUrl(bucket: string, path: string | null | undefined) {
  return useQuery({
    queryKey: ["signed-url", bucket, path],
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export async function uploadToBucket(
  bucket: string,
  userId: string,
  file: File,
) {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw error;
  return path;
}

export const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024;
export const ATTACHMENT_ACCEPT =
  "image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip";

export async function uploadAttachment(
  bucket: "announcements" | "resources",
  userId: string,
  file: File,
) {
  if (file.size > MAX_ATTACHMENT_SIZE)
    throw new Error("Le fichier dépasse la limite de 25 Mo.");
  return uploadToBucket(bucket, userId, file);
}

export const isVideo = (path: string) =>
  /\.(mp4|webm|mov|m4v)$/i.test(path);
export const isAudio = (path: string) => /\.(mp3|ogg|wav|m4a)$/i.test(path);
