import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const AUTH_PATHS = new Set(["/login", "/register"]);
const HOME_PATHS = new Set(["/", "/features", "/about"]);

export function Background3D() {
  const ref = useRef(null);
  const { pathname } = useLocation();
  const isAuthPage = AUTH_PATHS.has(pathname);
  const isHomePage = HOME_PATHS.has(pathname);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const isMobileOrCoarse = window.matchMedia?.("(max-width: 768px), (hover: none), (pointer: coarse)")?.matches;

    const setStaticDefaults = () => {
      el.style.setProperty("--bg3d-x", "0");
      el.style.setProperty("--bg3d-y", "0");
      el.style.setProperty("--bg3d-rx", "0deg");
      el.style.setProperty("--bg3d-ry", "0deg");
      el.style.setProperty("--pointer-x", "50%");
      el.style.setProperty("--pointer-y", "45%");
      el.style.setProperty("--glow-boost", "0.22");
    };

    if (reducedMotion || isMobileOrCoarse) {
      setStaticDefaults();
      return;
    }

    const maxTiltDeg = isHomePage ? 12 : 28;
    const smoothFactor = isHomePage ? 0.05 : 0.065;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let px = 50;
    let py = 45;
    let cpx = 50;
    let cpy = 45;
    let targetGlow = 0.2;
    let currentGlow = 0.2;
    let idleTimer = 0;
    let formFocused = false;

    const bumpActivity = (level = 1, holdMs = 900) => {
      targetGlow = Math.max(targetGlow, level);
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        targetGlow = formFocused ? 0.85 : 0.2;
      }, holdMs);
    };

    const onPointerMove = (e) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      tx = Math.max(-0.5, Math.min(0.5, e.clientX / w - 0.5));
      ty = Math.max(-0.5, Math.min(0.5, e.clientY / h - 0.5));
      px = Math.max(0, Math.min(100, (e.clientX / w) * 100));
      py = Math.max(0, Math.min(100, (e.clientY / h) * 100));
      bumpActivity(0.95, 1000);
    };

    const onPointerDown = () => bumpActivity(1, 700);

    const onPointerLeave = () => {
      tx = 0;
      ty = 0;
      px = 50;
      py = 45;
      targetGlow = formFocused ? 0.8 : 0.18;
    };

    const onFocusIn = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") {
        formFocused = true;
        bumpActivity(1, 1400);
      }
    };

    const onFocusOut = () => {
      window.setTimeout(() => {
        const activeTag = document.activeElement?.tagName;
        formFocused = activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT";
        if (!formFocused) targetGlow = 0.22;
      }, 20);
    };

    const onKeyDown = () => {
      if (formFocused) bumpActivity(1, 1100);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("focusout", onFocusOut);
    window.addEventListener("keydown", onKeyDown, { passive: true });

    const loop = () => {
      cx += (tx - cx) * smoothFactor;
      cy += (ty - cy) * smoothFactor;
      cpx += (px - cpx) * 0.08;
      cpy += (py - cpy) * 0.08;
      currentGlow += (targetGlow - currentGlow) * 0.06;

      el.style.setProperty("--bg3d-x", cx.toFixed(4));
      el.style.setProperty("--bg3d-y", cy.toFixed(4));
      el.style.setProperty("--bg3d-rx", `${(cx * maxTiltDeg).toFixed(2)}deg`);
      el.style.setProperty("--bg3d-ry", `${(-cy * maxTiltDeg).toFixed(2)}deg`);
      el.style.setProperty("--pointer-x", `${cpx.toFixed(2)}%`);
      el.style.setProperty("--pointer-y", `${cpy.toFixed(2)}%`);
      el.style.setProperty("--glow-boost", currentGlow.toFixed(3));

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(idleTimer);
      cancelAnimationFrame(raf);
    };
  }, [isHomePage]);

  const modeClass = isAuthPage ? "bg-3d--auth" : isHomePage ? "bg-3d--home" : "bg-3d--workspace";

  return (
    <div
      className={`bg-3d ${modeClass}`}
      aria-hidden="true"
      ref={ref}
    >
      <div className="bg-3d-spotlight" />
      <div className="orb-3d orb-a" />
      <div className="orb-3d orb-b" />
      <div className="orb-3d orb-c" />

      <div className="prism-stage prism-stage--primary">
        <div className="prism-aura" />
        <div className="prism-rig">
          <div className="orbital-ring orbital-ring-a" />
          <div className="orbital-ring orbital-ring-b" />
          <div className="prism-core" />
          <div className="prism-cube">
            <span className="cube-face face-front" />
            <span className="cube-face face-back" />
            <span className="cube-face face-right" />
            <span className="cube-face face-left" />
            <span className="cube-face face-top" />
            <span className="cube-face face-bottom" />
          </div>
        </div>
      </div>

      <div className="prism-stage prism-stage--secondary">
        <div className="prism-aura" />
        <div className="prism-rig">
          <div className="orbital-ring orbital-ring-a" />
          <div className="prism-core" />
          <div className="prism-cube">
            <span className="cube-face face-front" />
            <span className="cube-face face-back" />
            <span className="cube-face face-right" />
            <span className="cube-face face-left" />
            <span className="cube-face face-top" />
            <span className="cube-face face-bottom" />
          </div>
        </div>
      </div>

      <div className="bg-3d-particles">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
