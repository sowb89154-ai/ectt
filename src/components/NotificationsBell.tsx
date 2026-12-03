import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

export function NotificationsBell({ userId }: { userId: string | null }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const queryKey = ["notifications", userId] as const;

  const { data: notifications = [], isLoading } = useQuery({
    queryKey,
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!userId) return;
    let refreshTimer: number | undefined;
    let subscribedOnce = false;
    const refresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => {
        qc.invalidateQueries({ queryKey: ["notifications", userId] });
      }, 200);
    };

    const channel = supabase
      .channel(`notifications-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const notification = payload.new as NotificationRow;
          refresh();
          toast(notification.titre, { description: notification.contenu });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        refresh,
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (subscribedOnce) refresh();
        subscribedOnce = true;
      });

    return () => {
      window.clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [qc, userId]);

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ lu: true })
        .eq("id", id)
        .eq("user_id", userId!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey }),
    onError: () => toast.error("Impossible de marquer la notification comme lue."),
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ lu: true })
        .eq("user_id", userId!)
        .eq("lu", false);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey }),
    onError: () => toast.error("Impossible de tout marquer comme lu."),
  });

  const unread = notifications.filter((n) => !n.lu).length;

  const openNotification = (notification: NotificationRow) => {
    if (!notification.lu) markRead.mutate(notification.id);
    setOpen(false);
    const allowed = ["/annonces", "/messagerie", "/stories", "/ressources", "/seances", "/finances"] as const;
    const destination = allowed.find((path) => path === notification.link) ?? null;
    if (destination) navigate({ to: destination });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={unread ? `Notifications, ${unread} non lues` : "Notifications"}
          title="Notifications"
          className="relative text-muted-foreground"
        >
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <div className="flex items-center justify-between gap-3 pr-8">
            <SheetTitle>Notifications</SheetTitle>
            {unread > 0 && (
              <Button
                variant="ghost"
                size="sm"
                disabled={markAllRead.isPending}
                onClick={() => markAllRead.mutate()}
              >
                <CheckCheck className="size-4" /> Tout lire
              </Button>
            )}
          </div>
        </SheetHeader>
        <div className="flex-1 space-y-2 overflow-y-auto px-4 pb-6">
          {isLoading && (
            <p className="text-sm text-muted-foreground">Chargement des notifications…</p>
          )}
          {notifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => openNotification(notification)}
              className={`w-full rounded-xl border p-3 text-left transition hover:border-primary/40 ${
                notification.lu
                  ? "border-border bg-muted/40"
                  : "border-primary/25 bg-primary/5"
              }`}
            >
              <div className="flex items-start gap-2">
                {!notification.lu && (
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{notification.titre}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {notification.contenu}
                  </p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {new Date(notification.created_at).toLocaleString("fr-FR")}
                  </p>
                </div>
              </div>
            </button>
          ))}
          {!isLoading && !notifications.length && (
            <div className="py-12 text-center">
              <Bell className="mx-auto size-8 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                Aucune notification pour le moment.
              </p>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
