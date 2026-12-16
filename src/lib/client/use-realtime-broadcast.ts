"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

type RealtimeBroadcastOptions = {
  enabled?: boolean;
  fallbackIntervalMs?: number;
  onChange: () => void;
  onSync?: () => void;
  topic: string;
  privateChannel?: boolean;
  onConnectionChange?: (connected: boolean) => void;
};

export function useRealtimeBroadcast({
  enabled = true,
  fallbackIntervalMs = 60_000,
  onChange,
  onSync = onChange,
  topic,
  privateChannel = false,
  onConnectionChange,
}: RealtimeBroadcastOptions) {
  const connectedRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const onSyncRef = useRef(onSync);
  const onConnectionChangeRef = useRef(onConnectionChange);
  const changeTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
    onSyncRef.current = onSync;
    onConnectionChangeRef.current = onConnectionChange;
  }, [onChange, onSync, onConnectionChange]);

  useEffect(() => {
    if (!enabled || !topic) return;

    const scheduleChange = () => {
      if (changeTimeoutRef.current) {
        window.clearTimeout(changeTimeoutRef.current);
      }
      changeTimeoutRef.current = window.setTimeout(() => {
        onChangeRef.current();
        changeTimeoutRef.current = null;
      }, 200);
    };

    const syncIfVisible = () => {
      if (document.visibilityState === "visible") {
        onSyncRef.current();
      }
    };

    const supabase = createClient();
    const channel = supabase
      .channel(topic, { config: { private: privateChannel } })
      .on("broadcast", { event: "changed" }, scheduleChange)
      .subscribe((status) => {
        connectedRef.current = status === "SUBSCRIBED";
        onConnectionChangeRef.current?.(connectedRef.current);
        if (status === "SUBSCRIBED") {
          syncIfVisible();
        }
      });

    const fallbackInterval = window.setInterval(() => {
      if (!connectedRef.current) {
        syncIfVisible();
      }
    }, fallbackIntervalMs);

    window.addEventListener("focus", syncIfVisible);
    window.addEventListener("online", syncIfVisible);
    document.addEventListener("visibilitychange", syncIfVisible);

    return () => {
      connectedRef.current = false;
      if (changeTimeoutRef.current) {
        window.clearTimeout(changeTimeoutRef.current);
      }
      window.clearInterval(fallbackInterval);
      window.removeEventListener("focus", syncIfVisible);
      window.removeEventListener("online", syncIfVisible);
      document.removeEventListener("visibilitychange", syncIfVisible);
      void supabase.removeChannel(channel);
    };
  }, [enabled, fallbackIntervalMs, privateChannel, topic]);
}
