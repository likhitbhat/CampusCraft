import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Check,
  CreditCard,
  EnvelopeSimple,
  FileText,
  SpeakerHigh,
  SpeakerSlash,
  WarningCircle,
  WhatsappLogo,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  listAdminNotifications,
  mapAdminNotificationRow,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from "@/lib/dataService";
import { supabase } from "@/lib/supabase";
import { formatDateTime } from "@/lib/utils";
import { AdminNotification } from "@/types";

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore autoplay blocks
  }
}

function NotificationTypeIcon({ type }: { type: AdminNotification["type"] }) {
  switch (type) {
    case "payment_captured":
      return <CreditCard size={15} className="text-[#15803d] shrink-0" />;
    case "payment_failed":
      return <WarningCircle size={15} className="text-[#b91c1c] shrink-0" />;
    case "whatsapp_confirmed":
      return <WhatsappLogo size={15} className="text-[#15803d] shrink-0" />;
    case "contact_message":
      return <EnvelopeSimple size={15} className="text-[#8f6214] shrink-0" />;
    default:
      return <FileText size={15} className="text-[#8f6214] shrink-0" />;
  }
}

export function AdminNotificationBell() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveToast, setLiveToast] = useState<AdminNotification | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const { data: notifications = [] } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: () => listAdminNotifications(30),
    refetchInterval: 30_000,
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel("campuscraft-admin-notifications")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_notifications" },
        (payload) => {
          const item = mapAdminNotificationRow(
            payload.new as Parameters<typeof mapAdminNotificationRow>[0]
          );
          queryClient.setQueryData<AdminNotification[]>(["admin-notifications"], (old = []) => {
            if (old.some((n) => n.id === item.id)) return old;
            return [item, ...old].slice(0, 30);
          });
          void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
          void queryClient.invalidateQueries({ queryKey: ["admin-enquiries"] });
          setLiveToast(item);
          if (soundEnabled) playChime();
          window.setTimeout(() => {
            setLiveToast((curr) => (curr?.id === item.id ? null : curr));
          }, 6000);
        }
      )
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [queryClient, soundEnabled]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markReadMutation = useMutation({
    mutationFn: markAdminNotificationRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllAdminNotificationsRead,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
  });

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Admin notifications (${unreadCount} unread)`}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b3b6c2] transition-colors duration-150 hover:bg-[#252a38] hover:text-[#f4efe6] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9aa5b]"
      >
        <Bell size={17} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d9aa5b] px-1 font-mono text-[10px] font-semibold text-[#161923] tabular">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Admin notifications"
          className="fixed right-3 top-16 z-50 w-[min(92vw,380px)] rounded-2xl border border-[#1f1b16]/15 bg-[#fdfbf7] text-[#1f1b16] shadow-2xl sm:absolute sm:right-0 sm:top-10"
        >
          <div className="flex items-center justify-between border-b border-[#1f1b16]/10 px-4 py-3">
            <div>
              <p className="text-sm font-medium text-[#1f1b16]">Admin notifications</p>
              <p className="text-[11px] text-[#7b7266] tabular">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                aria-label={soundEnabled ? "Mute notification sound" : "Enable notification sound"}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#5e554a] hover:bg-[#efe9df] cursor-pointer"
                title={soundEnabled ? "Sound on" : "Sound muted"}
              >
                {soundEnabled ? <SpeakerHigh size={14} /> : <SpeakerSlash size={14} />}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllMutation.mutate()}
                  disabled={markAllMutation.isPending}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#8f6214] hover:bg-[#efe9df] cursor-pointer"
                >
                  <Check size={12} />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#1f1b16]/10">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#7b7266]">
                No alerts yet. Payments, enquiries, WhatsApp replies, and contact messages appear here
                in real time.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 text-xs transition-colors ${
                    n.isRead ? "bg-transparent" : "bg-[#efe9df]/55"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="mt-0.5">
                        <NotificationTypeIcon type={n.type} />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <p className="font-medium text-[#1f1b16]">{n.title}</p>
                        <p className="text-[#5e554a] leading-relaxed">{n.message}</p>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11px] text-[#7b7266] tabular">
                          <span>{formatDateTime(n.createdAt)}</span>
                          {n.enquiryId && (
                            <Link
                              to={`/admin/enquiries?open=${n.enquiryId}`}
                              onClick={() => {
                                setOpen(false);
                                if (!n.isRead) markReadMutation.mutate(n.id);
                              }}
                              className="font-medium text-[#8f6214] hover:underline"
                            >
                              Open {n.enquiryId}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(n.id)}
                        aria-label="Mark notification read"
                        className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium text-[#8f6214] hover:bg-[#efe9df] cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 w-[min(92vw,360px)] rounded-xl border border-[#d9aa5b]/40 bg-[#161923] p-4 text-[#f4efe6] shadow-2xl"
        >
          <div className="flex items-start gap-2.5">
            <NotificationTypeIcon type={liveToast.type} />
            <div className="min-w-0 flex-1 space-y-1 text-xs">
              <p className="font-medium text-[#f4efe6]">{liveToast.title}</p>
              <p className="text-[#b3b6c2]">{liveToast.message}</p>
              {liveToast.enquiryId && (
                <Link
                  to={`/admin/enquiries?open=${liveToast.enquiryId}`}
                  onClick={() => setLiveToast(null)}
                  className="inline-block pt-1 font-medium text-[#d9aa5b] hover:underline"
                >
                  Open {liveToast.enquiryId} →
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              className="text-xs text-[#878c9c] hover:text-[#f4efe6] cursor-pointer"
              aria-label="Dismiss alert"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
