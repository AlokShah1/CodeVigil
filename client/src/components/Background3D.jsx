import React, { useEffect, useRef } from "react";

export function Background3D() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      tx = Math.max(-0.5, Math.min(0.5, ((e.clientX - r.left) / r.width - 0.5)));
      ty = Math.max(-0.5, Math.min(0.5, ((e.clientY - r.top) / r.height - 0.5)));
    };
    const onLeave = () => { tx = 0; ty = 0; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);
    const loop = () => {
      cx += (tx - cx) * 0.04;
      cy += (ty - cy) * 0.04;
      if (el) {
        el.style.setProperty("--bg3d-x", cx.toFixed(4));
        el.style.setProperty("--bg3d-y", cy.toFixed(4));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="bg-3d" aria-hidden="true" ref={ref}>
      <div className="orb-3d orb-a" />
      <div className="orb-3d orb-b" />
      <div className="orb-3d orb-c" />
      <div className="bg-3d-particles" aria-hidden="true"><span /><span /><span /><span /></div>
    </div>
  );
}
