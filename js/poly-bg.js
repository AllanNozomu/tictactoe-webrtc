// Low-poly background: a jittered grid of shaded triangles drawn as an SVG behind the page.
const NS = 'http://www.w3.org/2000/svg';
const CELL = 90; // approximate triangle size in px

// Colors blend from top-left to bottom-right; each facet gets a small random brightness shift.
const FROM = [15, 23, 42];   // #0f172a
const TO = [49, 24, 71];     // deep violet

function shade(t, jitter) {
  const c = FROM.map((f, i) => Math.round(f + (TO[i] - f) * t + jitter));
  return `rgb(${c.map((v) => Math.max(0, Math.min(255, v))).join(',')})`;
}

function draw() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const cols = Math.ceil(w / CELL) + 1;
  const rows = Math.ceil(h / CELL) + 1;
  const sx = w / (cols - 1);
  const sy = h / (rows - 1);

  // Points on a grid, nudged randomly (edges stay on the border so there are no gaps).
  const pts = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const edgeX = c === 0 || c === cols - 1;
      const edgeY = r === 0 || r === rows - 1;
      pts.push([
        c * sx + (edgeX ? 0 : (Math.random() - 0.5) * sx * 0.7),
        r * sy + (edgeY ? 0 : (Math.random() - 0.5) * sy * 0.7),
      ]);
    }
  }

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const at = (r, c) => pts[r * cols + c];
  const tri = (a, b, c) => {
    const p = document.createElementNS(NS, 'polygon');
    p.setAttribute('points', [a, b, c].map((q) => q.join(',')).join(' '));
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const t = (cx / w + cy / h) / 2;
    const col = shade(t, (Math.random() - 0.5) * 14);
    p.setAttribute('fill', col);
    p.setAttribute('stroke', col); // hides hairline seams between facets
    svg.appendChild(p);
  };
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = at(r, c), b = at(r, c + 1), d = at(r + 1, c), e = at(r + 1, c + 1);
      if ((r + c) % 2) { tri(a, b, e); tri(a, e, d); }
      else { tri(a, b, d); tri(b, e, d); }
    }
  }

  let host = document.getElementById('poly-bg');
  if (!host) {
    host = document.createElement('div');
    host.id = 'poly-bg';
    host.setAttribute('aria-hidden', 'true');
    document.body.prepend(host);
  }
  host.replaceChildren(svg);
}

let timer;
let lastW = 0;
window.addEventListener('resize', () => {
  // Mobile browsers fire resize when the address bar moves; only redraw on width changes.
  if (window.innerWidth === lastW) return;
  clearTimeout(timer);
  timer = setTimeout(() => { lastW = window.innerWidth; draw(); }, 200);
});
lastW = window.innerWidth;
draw();
