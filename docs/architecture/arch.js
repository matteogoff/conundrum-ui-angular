// Draws the arrows in the architecture diagrams.
//
// Each .diagram may hold <script type="application/json" class="edge-list"> with [{from, to, type?, label?}],
// where from/to are element ids inside that diagram and type is flow | map | load (omit for a dependency).
// Inline .arr elements (between grid cells) take data-dir (r | l | lr), data-type and data-label.
(function () {
  const colour = { flow: 'var(--amber)', map: 'var(--cyan)', load: 'var(--note)', dep: 'var(--faint)' };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Picks the sides to join: top/bottom when the boxes are further apart vertically, else left/right.
  function anchor(a, b) {
    const gapV = Math.max(b.top - a.bottom, a.top - b.bottom);
    const gapH = Math.max(b.left - a.right, a.left - b.right);
    if (gapV >= gapH) {
      const down = b.top >= a.bottom;
      return { p1: { x: (a.left + a.right) / 2, y: down ? a.bottom : a.top }, p2: { x: (b.left + b.right) / 2, y: down ? b.top : b.bottom }, dir: 'v', k1: down ? 'b' : 't', k2: down ? 't' : 'b' };
    }
    const right = b.left >= a.right;
    return { p1: { x: right ? a.right : a.left, y: (a.top + a.bottom) / 2 }, p2: { x: right ? b.left : b.right, y: (b.top + b.bottom) / 2 }, dir: 'h', k1: right ? 'r' : 'l', k2: right ? 'l' : 'r' };
  }

  function draw(diagram) {
    const svg = diagram.querySelector('svg.edges');
    const list = diagram.querySelector('.edge-list');
    if (!svg || !list) return;
    const edges = JSON.parse(list.textContent);
    const host = diagram.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${host.width} ${host.height}`);
    const rect = (id) => {
      const el = diagram.querySelector('#' + id);
      if (!el) throw new Error(`diagram ${diagram.id}: no element #${id}`);
      const r = el.getBoundingClientRect();
      return { left: r.left - host.left, right: r.right - host.left, top: r.top - host.top, bottom: r.bottom - host.top };
    };
    const planned = edges.map((e) => ({ e, a: rect(e.from), b: rect(e.to) })).map((x) => ({ ...x, ...anchor(x.a, x.b) }));
    // Spread arrows that share a side of a box so they don't stack.
    const groups = {};
    planned.forEach((p) => { (groups[p.e.from + p.k1] ??= []).push([p, 'p1']); (groups[p.e.to + p.k2] ??= []).push([p, 'p2']); });
    Object.values(groups).forEach((g) => g.forEach(([p, key], i) => {
      const off = (i - (g.length - 1) / 2) * 16;
      if (p.dir === 'v') p[key].x += off; else p[key].y += off;
    }));
    const defs = `<defs>${Object.entries(colour).map(([t, c]) => `<marker id="m-${diagram.id}-${t}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join('')}</defs>`;
    let paths = '', labels = '';
    planned.forEach(({ e, p1, p2, dir }) => {
      const d = dir === 'v'
        ? `M${p1.x},${p1.y} C${p1.x},${(p1.y + p2.y) / 2} ${p2.x},${(p1.y + p2.y) / 2} ${p2.x},${p2.y}`
        : `M${p1.x},${p1.y} C${(p1.x + p2.x) / 2},${p1.y} ${(p1.x + p2.x) / 2},${p2.y} ${p2.x},${p2.y}`;
      paths += `<path class="${e.type || ''}" d="${d}" marker-end="url(#m-${diagram.id}-${e.type || 'dep'})"/>`;
      if (e.label) {
        const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2 - (dir === 'h' ? 13 : 0), w = e.label.length * 6.1 + 10;
        labels += `<rect class="lbl" x="${mx - w / 2}" y="${my - 8}" width="${w}" height="16"/><text x="${mx}" y="${my + 0.5}">${esc(e.label)}</text>`;
      }
    });
    svg.innerHTML = defs + paths + labels;
  }

  function inlineArrows() {
    document.querySelectorAll('.arch .arr').forEach((a) => {
      const dir = a.dataset.dir || 'r';
      const label = (a.dataset.label || '').split('\n').map(esc);
      const headR = '<path class="head" d="M92,2 L100,6 L92,10 z"/>', headL = '<path class="head" d="M8,2 L0,6 L8,10 z"/>';
      const line = `<path d="M${dir === 'l' || dir === 'lr' ? 7 : 0},6 H${dir === 'r' || dir === 'lr' ? 93 : 100}"/>`;
      a.innerHTML = `<span>${label.join('<br>')}</span><svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">${line}${dir !== 'l' ? headR : ''}${dir !== 'r' ? headL : ''}</svg>`;
    });
  }

  inlineArrows();
  const all = () => document.querySelectorAll('.arch .diagram').forEach(draw);
  window.addEventListener('load', all);
  window.addEventListener('resize', all);
  if (document.readyState === 'complete') all();
})();
