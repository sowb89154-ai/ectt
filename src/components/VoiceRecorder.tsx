import { useEffect, useRef, useState } from "react";
import { Mic, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function VoiceRecorder({ onRecorded, disabled }: { onRecorded: (file: File) => void; disabled: boolean }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const discard = useRef(false);
  const [recording, setRecording] = useState(false);
  const [starting, setStarting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => () => {
    discard.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    const limit = window.setTimeout(() => recorder.current?.stop(), 120000);
    return () => { window.clearInterval(timer); window.clearTimeout(limit); };
  }, [recording]);
  const start = async () => {
    setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("L’enregistrement vocal n’est pas disponible sur ce navigateur.");
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = input;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type));
      const instance = mimeType ? new MediaRecorder(input, { mimeType }) : new MediaRecorder(input);
      recorder.current = instance;
      const chunks: Blob[] = [];
      discard.current = false;
      instance.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      instance.onstop = () => {
        input.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: instance.mimeType });
        if (!discard.current && blob.size) {
          const ext = instance.mimeType.includes("mp4") ? "m4a" : instance.mimeType.includes("ogg") ? "ogg" : "weba";
          onRecorded(new File([blob], `note-vocale.${ext}`, { type: blob.type }));
        }
      };
      instance.start();
      setSeconds(0);
      setRecording(true);
    } catch {
      stream.current?.getTracks().forEach((track) => track.stop());
      toast.error("Microphone indisponible. Autorisez son accès ou joignez un fichier audio.");
    } finally { setStarting(false); }
  };
  return recording ? (
    <div className="flex shrink-0 items-center gap-1 text-destructive" role="status">
      <span className="text-xs tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
      <Button variant="ghost" size="icon" aria-label="Annuler l’enregistrement" onClick={() => { discard.current = true; recorder.current?.stop(); }}><X /></Button>
      <Button variant="ghost" size="icon" aria-label="Terminer l’enregistrement" onClick={() => recorder.current?.stop()}><Square /></Button>
    </div>
  ) : <Button variant="ghost" size="icon" className="size-11 shrink-0 rounded-full" title="Enregistrer une note vocale" aria-label="Enregistrer une note vocale" disabled={disabled || starting} onClick={start}><Mic /></Button>;
}