import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const AUTH_PATHS = new Set(["/login", "/register"]);
const HOME_PATHS = new Set(["/"]);
const EDITORIAL_PATHS = new Set(["/features", "/about", "/privacy-policy", "/terms-and-conditions", "/dashboard"]);

function hash2D(x, y, salt = 0) {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 1274126177, 2246822519) ^ Math.imul(salt + 1, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function getSpeckPalette() {
  const isDark = document.documentElement.classList.contains("dark");
  if (isDark) {
    return {
      gold: [213, 181, 104],
      wine: [169, 64, 90],
      baseAlphaMin: 0.14,
      baseAlphaRange: 0.12,
      activeBoost: 0.24,
    };
  }
  return {
    gold: [139, 106, 51],
    wine: [122, 38, 59],
    baseAlphaMin: 0.13,
    baseAlphaRange: 0.11,
    activeBoost: 0.22,
  };
}

function computeFadeWeight(x, y, width, height, isAuthPage) {
  const nx = x / Math.max(1, width);
  const ny = y / Math.max(1, height);

  if (isAuthPage) {
    // Softly clear behind centered auth heading & card column
    const dx = (nx - 0.5) / 0.26;
    const dy = (ny - 0.52) / 0.42;
    const dist = Math.sqrt(dx * dx + dy * dy);
    return 0.22 + 0.78 * Math.min(1, Math.max(0, (dist - 0.55) / 0.75));
  }

  // Home page: clear gently behind left/center hero copy while keeping perimeter airy
  const dx = (nx - 0.36) / 0.36;
  const dy = (ny - 0.44) / 0.38;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return 0.26 + 0.74 * Math.min(1, Math.max(0, (dist - 0.5) / 0.75));
}

export function Background3D() {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const { pathname } = useLocation();
  const isAuthPage = AUTH_PATHS.has(pathname);
  const isHomePage = HOME_PATHS.has(pathname);
  const isEditorialPage = EDITORIAL_PATHS.has(pathname);
  const showDots = isHomePage || isAuthPage;
  const showPrisms = isHomePage || isAuthPage || isEditorialPage;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const isMobileOrCoarse = window.matchMedia?.("(max-width: 768px), (hover: none), (pointer: coarse)")?.matches;
    const interactive = !reducedMotion && !isMobileOrCoarse;

    el.style.setProperty("--bg3d-x", "0");
    el.style.setProperty("--bg3d-y", "0");
    el.style.setProperty("--bg3d-rx", "0deg");
    el.style.setProperty("--bg3d-ry", "0deg");

    const canvas = showDots ? canvasRef.current : null;
    const ctx = canvas ? canvas.getContext("2d") : null;

    let width = window.innerWidth || 1200;
    let height = window.innerHeight || 800;
    let dpr = 1;
    let specks = [];
    let palette = getSpeckPalette();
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

    const CELL_SIZE = 66;
    const INFLUENCE_RADIUS = 185;
    const MAX_PUSH = 8;

    const buildField = () => {
      if (!canvas || !ctx) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth || 1200;
      height = window.innerHeight || 800;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const cols = Math.ceil(width / CELL_SIZE) + 2;
      const rows = Math.ceil(height / CELL_SIZE) + 2;
      const centerX = width * (isAuthPage ? 0.5 : 0.42);
      const centerY = height * 0.45;

      specks = [];
      for (let r = -1; r < rows; r++) {
        for (let c = -1; c < cols; c++) {
          // Skip ~38% of cells for generous negative space and non-grid feel
          if (hash2D(c, r, 1) < 0.38) continue;

          const jitterX = (hash2D(c, r, 2) - 0.5) * CELL_SIZE * 0.84;
          const jitterY = (hash2D(c, r, 3) - 0.5) * CELL_SIZE * 0.84;
          const ox = (c + 0.5) * CELL_SIZE + jitterX;
          const oy = (r + 0.5) * CELL_SIZE + jitterY;

          const radialAngle = Math.atan2(oy - centerY, ox - centerX);
          const angleJitter = (hash2D(c, r, 4) - 0.5) * 0.7;
          const isDash = hash2D(c, r, 5) > 0.42;

          specks.push({
            ox,
            oy,
            x: ox,
            y: oy,
            vx: 0,
            vy: 0,
            isDash,
            length: isDash ? 2.6 + hash2D(c, r, 6) * 2.1 : 1.15 + hash2D(c, r, 6) * 0.65,
            thickness: 1.15 + hash2D(c, r, 7) * 0.45,
            angle: radialAngle + angleJitter,
            alphaWeight: hash2D(c, r, 8),
            fade: computeFadeWeight(ox, oy, width, height, isAuthPage),
            tone: hash2D(c, r, 9) > 0.48 ? "gold" : "wine",
          });
        }
      }
    };

    const drawField = (interactiveFrame) => {
      if (!canvas || !ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < specks.length; i++) {
        const s = specks[i];
        let ratio = 0;

        if (interactiveFrame) {
          let destX = s.ox;
          let destY = s.oy;
          if (pointerStrength > 0.01) {
            const dx = s.ox - pointerX;
            const dy = s.oy - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < INFLUENCE_RADIUS * INFLUENCE_RADIUS && distSq > 0.001) {
              const dist = Math.sqrt(distSq);
              ratio = (1 - dist / INFLUENCE_RADIUS) * pointerStrength;
              const push = ratio * ratio * MAX_PUSH;
              destX = s.ox + (dx / dist) * push;
              destY = s.oy + (dy / dist) * push;
            }
          }
          s.vx = (s.vx + (destX - s.x) * 0.14) * 0.78;
          s.vy = (s.vy + (destY - s.y) * 0.14) * 0.78;
          s.x += s.vx;
          s.y += s.vy;
        }

        const [r, g, b] = palette[s.tone];
        const baseAlpha = palette.baseAlphaMin + s.alphaWeight * palette.baseAlphaRange;
        const alpha = Math.min(0.48, (baseAlpha + ratio * palette.activeBoost) * s.fade);
        const color = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;

        if (s.isDash) {
          const half = (s.length + ratio * 0.7) * 0.5;
          const dx = Math.cos(s.angle) * half;
          const dy = Math.sin(s.angle) * half;
          ctx.strokeStyle = color;
          ctx.lineWidth = s.thickness;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(s.x - dx, s.y - dy);
          ctx.lineTo(s.x + dx, s.y + dy);
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.length + ratio * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    if (showDots) {
      buildField();
    }

    if (!interactive || (!showDots && !showPrisms)) {
      if (showDots) drawField(false);

      const onResize = () => {
        if (!showDots) return;
        buildField();
        drawField(false);
      };
      const observer = new MutationObserver(() => {
        palette = getSpeckPalette();
        if (showDots) drawField(false);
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
      width = window.innerWidth || 1200;
      height = window.innerHeight || 800;
      if (showDots) buildField();
    };

    const observer = new MutationObserver(() => {
      palette = getSpeckPalette();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("resize", onResize, { passive: true });

    const maxTiltDeg = isHomePage ? 6 : isAuthPage ? 8 : 4;

    const tick = () => {
      pointerX += (targetX - pointerX) * 0.16;
      pointerY += (targetY - pointerY) * 0.16;
      pointerStrength += (targetStrength - pointerStrength) * 0.08;

      tiltX += (tiltTargetX - tiltX) * 0.05;
      tiltY += (tiltTargetY - tiltY) * 0.05;
      el.style.setProperty("--bg3d-x", tiltX.toFixed(4));
      el.style.setProperty("--bg3d-y", tiltY.toFixed(4));
      el.style.setProperty("--bg3d-rx", `${(tiltX * maxTiltDeg).toFixed(2)}deg`);
      el.style.setProperty("--bg3d-ry", `${(-tiltY * maxTiltDeg).toFixed(2)}deg`);

      if (showDots) {
        drawField(true);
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
  }, [isHomePage, isAuthPage, showDots, showPrisms]);

  const modeClass = isAuthPage
    ? "bg-3d--auth"
    : isHomePage
      ? "bg-3d--home"
      : isEditorialPage
        ? "bg-3d--editorial"
        : "bg-3d--minimal";

  return (
    <div className={`bg-3d ${modeClass}`} aria-hidden="true" ref={containerRef}>
      {showDots ? <canvas ref={canvasRef} className="bg-3d-dots" /> : null}

      {showPrisms ? (
        <>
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
        </>
      ) : null}
    </div>
  );
}
