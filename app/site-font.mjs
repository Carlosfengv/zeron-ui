// Rebuild with `fonttools ttLib.woff2 compress --hmtx-transform public/fonts/InterVariable.ttf`.
// Include the first 12 SHA-256 hex digits in the filename before caching it as immutable.
export const interFontPreload = Object.freeze({
  rel: "preload",
  as: "font",
  type: "font/woff2",
  href: "/fonts/InterVariable.0a41e5d057a6.woff2",
  crossOrigin: "anonymous",
});
