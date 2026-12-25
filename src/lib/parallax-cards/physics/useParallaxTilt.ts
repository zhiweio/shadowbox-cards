/**
 * @parallax-cards/ui — Headless Reusable Tilt, Idle Sway & Gyroscope Hook (`useParallaxTilt`)
 * Drives 120Hz frame-rate-independent exponential damping (`1 - exp(-dt * 9.6)`),
 * ambient breathing sway (`0.14 * sin(t * 1.58)`), and optional DeviceOrientation gyroscope.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MOTION_PHYSICS } from '../tokens/motionTokens';
import type { TiltVector } from '../types';

export interface UseParallaxTiltOptions {
  enabled?: boolean;
  gyroEnabled?: boolean;
  damping?: number;
  idleAmp?: number;
  idleFreq?: number;
}

export interface UseParallaxTiltResult {
  /** Ref containing live damped `{ x, y }` in [-1, 1] (zero React re-renders per frame) */
  tiltRef: React.MutableRefObject<TiltVector>;
  /** Raw pointer target setter (-1..1 normalized) */
  setPointerTarget: (nx: number, ny: number, active: boolean) => void;
  /** True when device supports DeviceOrientationEvent */
  gyroSupported: boolean;
  /** Requests iOS permission if needed and activates gyroscope */
  requestGyroPermission: () => Promise<boolean>;
}

interface DeviceOrientationWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useParallaxTilt(options: UseParallaxTiltOptions = {}): UseParallaxTiltResult {
  const {
    enabled = true,
    gyroEnabled = false,
    damping = MOTION_PHYSICS.tiltDamping,
    idleAmp = MOTION_PHYSICS.idleAmp,
    idleFreq = MOTION_PHYSICS.idleFreq,
  } = options;

  const tiltRef = useRef<TiltVector>({ x: 0, y: 0 });
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const gyroRef = useRef<{ x: number; y: number; active: boolean; baseBeta: number | null }>({
    x: 0,
    y: 0,
    active: false,
    baseBeta: null,
  });
  const [gyroSupported, setGyroSupported] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const hasReq =
        typeof (DeviceOrientationEvent as unknown as DeviceOrientationWithPermission)
          .requestPermission === 'function';
      setGyroSupported(coarse || hasReq);
    }
  }, []);

  const requestGyroPermission = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
    const ctor = DeviceOrientationEvent as unknown as DeviceOrientationWithPermission;
    if (typeof ctor.requestPermission === 'function') {
      try {
        const res = await ctor.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return true;
  }, []);

  useEffect(() => {
    if (!enabled || !gyroEnabled || typeof window === 'undefined') {
      gyroRef.current.active = false;
      gyroRef.current.baseBeta = null;
      return;
    }

    gyroRef.current.active = true;
    gyroRef.current.baseBeta = null;

    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (gyroRef.current.baseBeta === null) {
        gyroRef.current.baseBeta = Math.max(15, Math.min(75, e.beta));
      }
      const dBeta = e.beta - gyroRef.current.baseBeta;
      gyroRef.current.x = Math.max(-1, Math.min(1, e.gamma / 28));
      gyroRef.current.y = Math.max(-1, Math.min(1, -dBeta / 28));
    };

    window.addEventListener('deviceorientation', onOrient, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrient);
      gyroRef.current.active = false;
    };
  }, [enabled, gyroEnabled]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let rafId = 0;
    let last = performance.now();
    const start = last;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const t = (now - start) / 1000;

      const idle = reduced ? 0 : idleAmp * Math.sin(t * idleFreq);
      let tx = idle;
      let ty = 0.41 * idle;

      if (pointerRef.current.active) {
        tx = Math.max(-1, Math.min(1, pointerRef.current.x * 1.23 + idle));
        ty = Math.max(-1, Math.min(1, pointerRef.current.y + 0.41 * idle));
      } else if (gyroRef.current.active) {
        tx = Math.max(-1, Math.min(1, gyroRef.current.x + idle * 0.4));
        ty = Math.max(-1, Math.min(1, gyroRef.current.y + idle * 0.25));
      }

      const alpha = 1 - Math.exp(-dt * damping);
      tiltRef.current.x += (tx - tiltRef.current.x) * alpha;
      tiltRef.current.y += (ty - tiltRef.current.y) * alpha;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [enabled, damping, idleAmp, idleFreq]);

  const setPointerTarget = useCallback((nx: number, ny: number, active: boolean) => {
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;
    pointerRef.current.active = active;
  }, []);

  return {
    tiltRef,
    setPointerTarget,
    gyroSupported,
    requestGyroPermission,
  };
}
