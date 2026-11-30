/* Stands in for playhtml in the extension build, where other walkers are switched off.
   Nothing here is ever called, because the extension never connects. */
export const playhtml = {
  init() { throw new Error("other walkers are switched off in the extension"); },
  ready: Promise.reject(new Error("off")),
  people: null,
  createPageData() { throw new Error("off"); },
};
playhtml.ready.catch(() => {});
