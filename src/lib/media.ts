import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Télécharge un fichier privé avec les droits actuels (aucun lien partageable). */
export function useSignedUrl(bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  useEffect(() => {
    if (!path) { setUrl(null); return; }
    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setIsError(false);
    supabase.storage.from(bucket).download(`${path}?t=${Date.now()}`).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) { setIsError(true); return; }
      objectUrl = URL.createObjectURL(data);
      setUrl(objectUrl);
    });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [bucket, path]);
  return { data: url, isError, isLoading: !!path && !url && !isError };
}

/** Télécharge une story avec les droits actuels, sans lien signé réutilisable. */
export function useStoryMediaUrl(path: string) {
  const [url, setUrl] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setIsError(false);

    const freshPath = `${path}?t=${Date.now()}`;
    supabase.storage.from("stories").download(freshPath).then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        setIsError(true);
        return;
      }
      objectUrl = URL.createObjectURL(data);
      setUrl(objectUrl);
    });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  return { url, isError, isLoading: !url && !isError };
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
export const isAudio = (path: string) => /\.(mp3|ogg|wav|m4a|weba)$/i.test(path);
