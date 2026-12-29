/* Stockfish 17.1 (lite, single-threaded WebAssembly) in a worker. It runs on this device, works offline once
   the files are cached, and needs no special server headers, so it runs on GitHub Pages.
   It is loaded only when first needed. If WebAssembly or workers are missing, every call rejects and the
   app falls back to its own small engine. Stockfish is GPL-3.0: see js/vendor/stockfish/COPYING.txt. */
const TCEngine = (() => {
  const URL = 'js/vendor/stockfish/stockfish.js';
  let worker = null, ready = null, failed = false, listener = null, chain = Promise.resolve();
  function start() {
    if (failed) return Promise.reject(new Error('engine unavailable'));
    if (ready) return ready;
    ready = new Promise((resolve, reject) => {
      if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') { failed = true; return reject(new Error('no wasm')); }
      let ok = false;
      const fail = err => { if (ok) return; failed = true; clearTimeout(timer); try { worker && worker.terminate(); } catch (e) {} reject(err); };
      const timer = setTimeout(() => fail(new Error('engine timed out')), 20000);
      try { worker = new Worker(URL); } catch (e) { return fail(e); }
      worker.onerror = e => fail(new Error('engine failed to load'));
      worker.onmessage = e => {
        const line = String(e.data || '');
        if (!ok && line === 'uciok') worker.postMessage('isready');
        else if (!ok && line === 'readyok') { ok = true; clearTimeout(timer); resolve(); }
        else if (listener) listener(line);
      };
      worker.postMessage('uci');
    });
    return ready;
  }
  /* One search at a time. Resolves with {from, to, promotion} or null (no legal move).
     opt: skill 0-20, movetime in ms, or depth. multipv returns [{move, cp, mate}] instead. */
  function search(fen, opt = {}) {
    const run = () => start().then(() => new Promise((resolve, reject) => {
      const lines = {};
      const limit = setTimeout(() => { listener = null; reject(new Error('search timed out')); }, (opt.movetime || 0) + 15000);
      listener = line => {
        if (line.startsWith('info') && opt.multipv) {
          const pv = / multipv (\d+)/.exec(line), sc = / score (cp|mate) (-?\d+)/.exec(line), mv = / pv (\S+)/.exec(line);
          if (pv && sc && mv) lines[pv[1]] = { move: mv[1], cp: sc[1] === 'cp' ? +sc[2] : null, mate: sc[1] === 'mate' ? +sc[2] : null };
        } else if (line.startsWith('bestmove')) {
          clearTimeout(limit); listener = null;
          if (opt.multipv) return resolve(Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]));
          const m = line.split(' ')[1];
          resolve(m && m !== '(none)' ? { from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] || undefined } : null);
        }
      };
      worker.postMessage('setoption name MultiPV value ' + (opt.multipv || 1));
      worker.postMessage('setoption name Skill Level value ' + (opt.skill == null ? 20 : opt.skill));
      worker.postMessage('position fen ' + fen);
      worker.postMessage(opt.depth ? 'go depth ' + opt.depth : 'go movetime ' + (opt.movetime || 500));
    }));
    const p = chain.then(run, run);
    chain = p.catch(() => {});
    return p;
  }
  /* Ends the current search early. Its result still arrives; callers check it is still wanted. */
  function stop() { if (worker && listener) worker.postMessage('stop'); }
  return { search, stop, warm: () => start().then(() => true, () => false), get failed() { return failed; } };
})();
