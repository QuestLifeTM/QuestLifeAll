import { useEffect } from "react";

/** Shared browser affordances; motion never delays an action or moves a focused target. */
export function WebPolish() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const style = document.createElement("style");
    style.textContent = `
      html { background: #090a0b; color-scheme: dark; }
      * { scrollbar-width: thin; scrollbar-color: #41454d transparent; }
      [role="button"], [role="switch"], input, textarea { transition: background-color 120ms ease-out, border-color 120ms ease-out, opacity 120ms ease-out; }
      [role="button"]:hover:not([aria-disabled="true"]) { filter: brightness(1.12); }
      [role="button"]:focus-visible, [role="switch"]:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid #abcef5 !important; outline-offset: 3px; }
      input, textarea { caret-color: #abcef5; }
      ::selection { background: #455567; color: #fff; }
      [data-toast="enter"] { animation: toast-in 220ms cubic-bezier(.23,1,.32,1) both; }
      [data-toast="exit"] { animation: toast-out 140ms ease-out both; }
      [data-drawer="open"] { animation: drawer-in 220ms cubic-bezier(.23,1,.32,1) both; }
      @keyframes drawer-in { from { opacity: 0; transform: translateX(-20px); } to { opacity: 1; transform: translateX(0); } }
      @keyframes toast-in { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }
      @keyframes toast-out { to { opacity: 0; transform: translateX(12px); } }
      @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; } }
    `;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
  return null;
}
