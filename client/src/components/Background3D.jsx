import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const AUTH_PATHS = new Set(["/login", "/register"]);
const HOME_PATHS = new Set(["/"]);

function getDotPalette() {
  const isDark = document.documentElement.classList.contains("dark");
  if (isDark) {
    return {
      base: "rgba(189, 174, 177, 0.22)",
      gold: [213, 181, 104],
      wine: [169, 64, 90],
    };
  }
  return {
    base: "rgba(111, 93, 97, 0.24)",
    gold: [139, 106, 51],
    wine: [122, 38, 59],
  };
}

export function Background3D() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const { pathname } = useLocation();
  const isAuthPage = AUTH_PATHS.has(pathname);
  const isHomePage = HOME_PATHS.has(pathname);

  useEffect(() => {
    const el = containerRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const isMobileOrCoarse = window.matchMedia?.("(max-width: 768px), (hover: none), (pointer: coarse)")?.matches;
    const interactive = !reducedMotion && !isMobileOrCoarse;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dots = [];
    let palette = getDotPalette();
    let raf = 0;

    let targetX = -9999;
    let targetY = -9999;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerStrength = 0;
    let targetStrength = 0;

    let tiltTargetX = 0;
    let tiltTargetY = 0;
    let tiltX = 0;
    let tiltY = 0;

    const SPACING = 22;
    const INFLUENCE_RADIUS = 260;

    const buildGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth || 1200;
      height = window.innerHeight || 800;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const cols = Math.floor(width / SPACING) + 2;
      const rows = Math.floor(height / SPACING) + 2;
      const offsetX = (width % SPACING) / 2;
      const offsetY = (height % SPACING) / 2;

      dots = [];
      for (let r = -1; r < rows; r++) {
        for (let c = -1; c < cols; c++) {
          const x = offsetX + c * SPACING;
          const y = offsetY + r * SPACING;
          dots.push({
            ox: x,
            oy: y,
            x,
            y,
            vx: 0,
            vy: 0,
            accent: (Math.abs(r) + Math.abs(c)) % 3 === 0 ? "wine" : "gold",
          });
        }
      }
    };

    const drawStatic = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = palette.base;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        ctx.beginPath();
        ctx.arc(d.ox, d.oy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    buildGrid();
    el.style.setProperty("--bg3d-x", "0");
    el.style.setProperty("--bg3d-y", "0");
    el.style.setProperty("--bg3d-rx", "0deg");
    el.style.setProperty("--bg3d-ry", "0deg");

    if (!interactive) {
      drawStatic();
      const onResize = () => {
        buildGrid();
        drawStatic();
      };
      const observer = new MutationObserver(() => {
        palette = getDotPalette();
        drawStatic();
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
      window.addEventListener("resize", onResize, { passive: true });
      return () => {
        window.removeEventListener("resize", onResize);
        observer.disconnect();
      };
    }

    const onPointerMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      targetStrength = 1;
      const w = width || 1;
      const h = height || 1;
      tiltTargetX = Math.max(-0.5, Math.min(0.5, e.clientX / w - 0.5));
      tiltTargetY = Math.max(-0.5, Math.min(0.5, e.clientY / h - 0.5));
    };

    const onPointerLeave = () => {
      targetStrength = 0;
      tiltTargetX = 0;
      tiltTargetY = 0;
    };

    const onResize = () => {
      buildGrid();
    };

    const observer = new MutationObserver(() => {
      palette = getDotPalette();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("resize", onResize, { passive: true });

    const maxTiltDeg = isHomePage ? 8 : isAuthPage ? 14 : 6;

    const tick = () => {
      pointerX += (targetX - pointerX) * 0.18;
      pointerY += (targetY - pointerY) * 0.18;
      pointerStrength += (targetStrength - pointerStrength) * 0.08;

      tiltX += (tiltTargetX - tiltX) * 0.05;
      tiltY += (tiltTargetY - tiltY) * 0.05;
      el.style.setProperty("--bg3d-x", tiltX.toFixed(4));
      el.style.setProperty("--bg3d-y", tiltY.toFixed(4));
      el.style.setProperty("--bg3d-rx", `${(tiltX * maxTiltDeg).toFixed(2)}deg`);
      el.style.setProperty("--bg3d-ry", `${(-tiltY * maxTiltDeg).toFixed(2)}deg`);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        let destX = d.ox;
        let destY = d.oy;
        let ratio = 0;

        if (pointerStrength > 0.01) {
          const dx = d.ox - pointerX;
          const dy = d.oy - pointerY;
          const distSq = dx * dx + dy * dy;
          if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            ratio = (1 - dist / INFLUENCE_RADIUS) * pointerStrength;
            const push = ratio * ratio * 16;
            destX = d.ox + (dx / dist) * push;
            destY = d.oy + (dy / dist) * push;
          }
        }

        d.vx = (d.vx + (destX - d.x) * 0.14) * 0.76;
        d.vy = (d.vy + (destY - d.y) * 0.14) * 0.76;
        d.x += d.vx;
        d.y += d.vy;

        const radius = 1.5 + ratio * 2.1;
        if (ratio > 0.04) {
          const [r, g, b] = palette[d.accent];
          const alpha = 0.26 + ratio * 0.58;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = palette.base;
        }

        ctx.beginPath();
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [isHomePage, isAuthPage]);

  const modeClass = isAuthPage ? "bg-3d--auth" : isHomePage ? "bg-3d--home" : "bg-3d--workspace";

  return (
    <div className={`bg-3d ${modeClass}`} aria-hidden="true" ref={containerRef}>
      <canvas ref={canvasRef} className="bg-3d-dots" />

      <div className="prism-stage prism-stage--primary">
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
    </div>
  );
}
