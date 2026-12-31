import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import legalDetails from "../../../../shared/legalDetails.json";

const isProgressRoute = (pathname) => /^\/(?:privacy|terms|refund-policy|faq)(?:\/|$)/.test(pathname);
const isActionRoute = (pathname) => /^\/(?:trips(?:\/|$)|payment(?:\/|$))/.test(pathname);

export function PageScrollProgress() {
  const { pathname } = useLocation();
  const [progress, setProgress] = useState({ visible: false, value: 0 });
  const enabled = isProgressRoute(pathname);

  useEffect(() => {
    if (!enabled) {
      setProgress({ visible: false, value: 0 });
      return undefined;
    }
    const updateProgress = () => {
      const documentHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      const maxScroll = documentHeight - window.innerHeight;
      setProgress({
        visible: maxScroll > 180,
        value: maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0,
      });
    };
    const content = document.getElementById("main-content") || document.body;
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateProgress);
    resizeObserver?.observe(content);
    const mutationObserver = typeof MutationObserver === "undefined" ? null : new MutationObserver(updateProgress);
    mutationObserver?.observe(content, { childList: true, characterData: true, subtree: true });
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    updateProgress();
    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [enabled, pathname]);

  if (!enabled || !progress.visible) return null;
  return (
    <div
      className="page-scroll-progress"
      role="progressbar"
      aria-label="Page reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress.value)}
      style={{ transform: `scaleX(${progress.value / 100})` }}
    />
  );
}

export function BackToTop() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 480);
    window.addEventListener("scroll", updateVisibility, { passive: true });
    updateVisibility();
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible || isActionRoute(pathname)) return null;
  return (
    <button className="back-to-top" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <span aria-hidden="true">↑</span> Back to top
    </button>
  );
}

export function FloatingContact() {
  const { pathname } = useLocation();
  if (isActionRoute(pathname)) return null;
  return (
    <a className="floating-contact" href={`mailto:${legalDetails.supportEmail}`} aria-label={`Email support at ${legalDetails.supportEmail}`}>
      <span aria-hidden="true">@</span> Contact support
    </a>
  );
}