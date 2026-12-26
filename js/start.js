// Everything is loaded: prepare the world, then hand over to the loop.
W.begin = (async () => { if (W.menu) W.menu.loading(); await W.ready((l, k) => W.menu?.progress(l, k)); if (!window.STILL) W.run(); W.menu?.open(); W.S.ready = true; })().catch(e => { console.error(e); W.S.broken = String(e); });
