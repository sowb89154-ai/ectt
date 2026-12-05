import { PageHeading } from "@/components/PageHeading";
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { toast } from "sonner";
import { RequireAuth } from "@/components/RequireAuth";
import { MemberAvatar } from "@/components/MemberAvatar";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePermissions, fullName } from "@/lib/ectt";
import { uploadToBucket } from "@/lib/media";
import { InstallCard } from "@/components/InstallCard";

export const Route = createFileRoute("/profil")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },

      { title: "Mon profil — ECTT Club Connect" },
      {
        name: "description",
        content:
          "Modifiez votre photo de profil et vos informations de membre du English Club Thierry Togola.",
      },
      { property: "og:title", content: "Mon profil — ECTT" },
      {
        property: "og:description",
        content: "Photo de profil et informations personnelles du membre.",
      },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Profil />
    </RequireAuth>
  ),
});

function Profil() {
  const perms = usePermissions();
  const qc = useQueryClient();
  const profile = perms.profile;
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) {
      setPrenom(profile.prenom);
      setNom(profile.nom);
    }
  }, [profile]);

  const { data: contact } = useQuery({
    queryKey: ["my-contact", perms.userId],
    enabled: !!perms.userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profile_contacts")
        .select("telephone")
        .eq("user_id", perms.userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (contact) {
      setTelephone(contact.telephone ?? "");
    }
  }, [contact]);

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("profiles")
        .update({
          prenom: prenom.trim(),
          nom: nom.trim(),
        })
        .eq("id", perms.userId!);
      if (error) throw error;
      const { error: cErr } = await supabase
        .from("profile_contacts")
        .upsert(
          { user_id: perms.userId!, telephone: telephone.trim() },
          { onConflict: "user_id" },
        );
      if (cErr) throw cErr;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["members"] });
      qc.invalidateQueries({ queryKey: ["my-contact"] });
      toast.success("Profil mis à jour");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onPhoto = async (file: File) => {
    setBusy(true);
    try {
      const path = await uploadToBucket("avatars", perms.userId!, file);
      const { error } = await supabase
        .from("profiles")
        .update({ photo_url: path })
        .eq("id", perms.userId!);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["members"] });
      toast.success("Photo de profil mise à jour");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec du téléversement");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeading title="Mon profil" icon={UserRound} />

      <div className="surface-card flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center">
        <MemberAvatar
          photoUrl={profile?.photo_url}
          name={profile ? fullName(profile) : "Membre"}
          className="size-20"
        />
        <div className="min-w-0 w-full space-y-1.5">
          <Label htmlFor="photo">Photo de profil</Label>
          <Input
            id="photo"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onPhoto(f);
            }}
          />
          <p className="text-xs text-muted-foreground">JPG ou PNG, 5 Mo max.</p>
        </div>
      </div>

      <div className="surface-card space-y-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prenom">Prénom</Label>
            <Input id="prenom" value={prenom} maxLength={60} onChange={(e) => setPrenom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="nom">Nom</Label>
            <Input id="nom" value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tel">Téléphone</Label>
          <Input id="tel" value={telephone} maxLength={30} onChange={(e) => setTelephone(e.target.value)} />
        </div>
        <Button onClick={() => save.mutate()} disabled={!prenom.trim() || !nom.trim()}>
          Enregistrer
        </Button>
      </div>

      <InstallCard />
    </div>
  );
}
