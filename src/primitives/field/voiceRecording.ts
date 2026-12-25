"use client";

import { type CameraFailure, whyOf } from "@sincpro/web-ui/primitives/field/cameraStream";
import { captureName } from "@sincpro/web-ui/primitives/field/captureName";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* What records a voice, wherever it is asked for —a message, a field, a file of a record—: the
   microphone is opened, said why when it cannot be, and LET GO. It stops with whoever recorded
   it, also while the browser was still asking for permission. */

const subscribe = () => () => {};
const canRecord = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  navigator.mediaDevices?.getUserMedia !== undefined;

/** Whether this browser can record — false on the server and before hydration. */
export function useCanRecord(): boolean {
  return useSyncExternalStore(subscribe, canRecord, () => false);
}

export type VoiceRecordingState =
  | { is: "idle" }
  | { is: "asking" }
  | { is: "recording"; stream: MediaStream }
  | { is: "failed"; why: CameraFailure };

/** What was recorded, named with its date, and how long it is. */
export type RecordedVoice = { file: File; seconds: number };

export function useVoiceRecording({
  name,
  maxSeconds,
  onRecorded,
}: {
  /** The word the file is named with: «Nota de voz 2026-12-24 15.32.07.webm». */
  name: string;
  /** It stops by itself, and keeps, after this many. Without it, when somebody stops it. */
  maxSeconds?: number;
  onRecorded: (voice: RecordedVoice) => void;
}) {
  const [state, setState] = useState<VoiceRecordingState>({ is: "idle" });
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  /** Each start is a turn. The microphone that arrives for one already over is let go: nobody
   *  could stop it. */
  const turn = useRef(0);
  /* What it is named with and who takes it are read when it ends: another language in the middle
     of a recording does not start another. */
  const latest = useRef({ name, onRecorded });
  useEffect(() => {
    latest.current = { name, onRecorded };
  });

  const discard = useCallback(() => {
    turn.current += 1;
    const active = recorder.current;
    recorder.current = null;
    if (active !== null && active.state !== "inactive") active.stop();
    setState({ is: "idle" });
  }, []);
  /* Left while recording: the microphone goes off and what was said goes to nobody. */
  useEffect(() => discard, [discard]);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    /* One at a time: the one before would go on with nobody to stop it. */
    discard();
    const mine = turn.current;
    setElapsed(0);
    /* A page without `https` has no `mediaDevices` at all: nobody refused anything. */
    if (navigator.mediaDevices?.getUserMedia === undefined)
      return setState({ is: "failed", why: "insecure" });
    setState({ is: "asking" });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (turn.current === mine) setState({ is: "failed", why: whyOf(error) });
      return;
    }
    const letGo = () => stream.getTracks().forEach((track) => track.stop());
    if (turn.current !== mine) return letGo();
    const chunks: Blob[] = [];
    const from = Date.now();
    let media: MediaRecorder;
    try {
      media = new MediaRecorder(stream);
      media.start();
    } catch (error) {
      /* The microphone is open and nothing records from it: off, and said why. */
      letGo();
      return setState({ is: "failed", why: whyOf(error) });
    }
    recorder.current = media;
    media.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    media.onstop = () => {
      letGo();
      if (turn.current !== mine) return;
      recorder.current = null;
      setState({ is: "idle" });
      if (chunks.length === 0) return;
      /* «audio/webm;codecs=opus»: the server is told what it is, not how it was made. */
      const type = (media.mimeType === "" ? "audio/webm" : media.mimeType).split(";")[0]!;
      const named = captureName(latest.current.name, new Date(), type);
      const file = new File(chunks, named, { type });
      latest.current.onRecorded({ file, seconds: (Date.now() - from) / 1000 });
    };
    setState({ is: "recording", stream });
  }, [discard]);

  const isRecording = state.is === "recording";
  useEffect(() => {
    if (!isRecording) return;
    const from = Date.now();
    const timer = setInterval(() => {
      const seconds = (Date.now() - from) / 1000;
      setElapsed(seconds);
      if (maxSeconds !== undefined && seconds >= maxSeconds) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [isRecording, maxSeconds, stop]);

  return { state, elapsed, start, stop, discard };
}

const EVERY = 100;
/** How many of the last levels are kept: five seconds. */
const KEPT = 50;

/**
 * How loud it is being, from 0 to 1, a few seconds back: what tells a person that they are heard.
 * Empty until there is one, and where the browser cannot measure it.
 */
export function useSoundLevels(stream: MediaStream | null): readonly number[] {
  const [levels, setLevels] = useState<readonly number[]>([]);
  useEffect(() => {
    if (stream === null || typeof AudioContext === "undefined") return;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const timer = setInterval(() => {
      /* Until it runs there is nothing to measure: silence would be a lie. */
      if (context.state !== "running") return;
      analyser.getFloatTimeDomainData(samples);
      const loudest = samples.reduce((most, one) => Math.max(most, Math.abs(one)), 0);
      setLevels((before) => [...before, Math.min(1, loudest)].slice(-KEPT));
    }, EVERY);
    return () => {
      clearInterval(timer);
      setLevels([]);
      void context.close();
    };
  }, [stream]);
  return levels;
}
