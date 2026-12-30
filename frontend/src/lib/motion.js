/** False when the phone asks for less motion, or the browser can't animate. */
export function canAnimate() {
  return (
    typeof Element.prototype.animate === "function" &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}
