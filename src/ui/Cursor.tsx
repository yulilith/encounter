import { memo } from "react";
import { CURSOR_OPACITY } from "../config";

/* The gooey cursor blob. The engine moves its circles every frame. */
export const Cursor = memo(function Cursor() {
  return (
    <svg id="stick" viewBox="0 0 260 260" aria-hidden="true">
      <defs>
        <filter id="goo" x="-70%" y="-70%" width="240%" height="240%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
          <feGaussianBlur stdDeviation="1" />
        </filter>
        <radialGradient id="core">
          <stop offset="0" stopColor="#cfcecb" />
          <stop offset=".5" stopColor="#d5d4d1" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g filter="url(#goo)" fill="#ffffff" opacity={CURSOR_OPACITY}>
        <circle id="sTail2" cx="130" cy="130" r="13" />
        <circle id="sTail1" cx="130" cy="130" r="21" />
        <circle id="sBody" cx="130" cy="130" r="33" />
        <circle id="sLobe" cx="130" cy="130" r="20" />
      </g>
      <circle id="sKnob" cx="130" cy="130" r="28" fill="url(#core)" />
    </svg>
  );
});
