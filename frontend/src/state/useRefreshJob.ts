// Polls the shared background-refresh job: every second while one is running, every 15s otherwise
// (so a refresh someone else started still shows up). Calls onFinished when a running job ends.

import { useEffect, useRef, useState } from "react";
import type { RefreshJob } from "../types";
import { api } from "../lib/api";

const FAST_MS = 1000;
const IDLE_MS = 15000;

export function useRefreshJob(enabled: boolean, onFinished: (job: RefreshJob) => void): RefreshJob | null {
  const [job, setJob] = useState<RefreshJob | null>(null);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gen = 0; // bumped on each kick so an in-flight poll from an older chain can't reschedule
    let lastState: RefreshJob["state"] | undefined;

    const poll = async (myGen: number) => {
      let next = IDLE_MS;
      try {
        const j = await api.refreshStatus();
        if (myGen !== gen) return;
        if (lastState === "running" && j.state !== "running") onFinishedRef.current(j);
        lastState = j.state;
        setJob(j);
        if (j.state === "running") next = FAST_MS;
      } catch {
        if (myGen !== gen) return;
      }
      timer = setTimeout(() => poll(myGen), next);
    };
    const kick = () => {
      clearTimeout(timer);
      poll(++gen);
    };

    kick();
    window.addEventListener("beacon-refresh-started", kick);
    return () => {
      gen++;
      clearTimeout(timer);
      window.removeEventListener("beacon-refresh-started", kick);
    };
  }, [enabled]);

  return job;
}
