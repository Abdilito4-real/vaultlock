"use client";

import { useEffect } from "react";

// Safety net for a known Radix Dialog/AlertDialog issue: when one dialog
// closes and another opens back-to-back (as in the export flow — confirm
// AlertDialog -> PIN Dialog), the pointer-events:none lock Radix puts on
// <body> while a dialog is open can occasionally survive after the last
// one closes, leaving the whole app unclickable. If we ever see that
// lock with no dialog actually open, clear it.
export default function DialogBodyFix() {
  useEffect(() => {
    const clearIfStuck = () => {
      if (document.body.style.pointerEvents !== "none") return;
      const anyOpen = document.querySelector(
        '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]'
      );
      if (!anyOpen) {
        document.body.style.pointerEvents = "";
      }
    };

    const observer = new MutationObserver(clearIfStuck);
    observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });

    return () => observer.disconnect();
  }, []);

  return null;
}
