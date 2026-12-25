/**
 * Whether `element` matches `:focus-visible`. Engines without the pseudo-class (Safari < 15.4)
 * get the `openidea-fv` class from the compatibility layer in `public/compat.js`.
 */
export function isFocusVisible(element: Element): boolean {
  if (element.classList.contains("openidea-fv")) return true;
  try {
    return element.matches(":focus-visible");
  } catch {
    return false;
  }
}
