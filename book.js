// The canvas uses the same coordinates as the photographed book (1672 × 941).
// Anchor both ends of the spine. Integrate the local angle along each edge
// so the paper keeps its length while the breeze curls the free corners.
(() => {
  const canvas = document.getElementById('pages');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, PI } = Math;
  const steps = 84;
  const origin = [780, 334];
  const grain = document.createElement('canvas');
  grain.width = grain.height = 192;
  const ink = grain.getContext('2d');
  const pixels = ink.createImageData(192, 192);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const tone = Math.random() > .5 ? 255 : 55;
    pixels.data.set([tone, tone * .89, tone * .68, Math.random() * 18], i);
  }
  ink.putImageData(pixels, 0, 0);
  const texture = ctx.createPattern(grain, 'repeat');

  function edge(near, turn, time) {
    const length = near ? 415 : 333;
    let x = near ? 1272 : 1268;
    let y = near ? 795 : 726;
    const points = [{ x, y }];
    const lift = sin(turn * PI);
    const twist = (near ? 1 : -1) * (.38 * Math.tanh(14 * (turn - .32)) + .06 * sin(time * 3.1));
    for (let i = 1; i <= steps; i++) {
      const u = (i - .5) / steps;
      const curl = .37 * cos(PI * u) + .16 * sin(2 * PI * u + time * 2.2);
      const root = (near ? 1.23 : 1.01) * Math.exp(-u * 12);
      const angle = PI * turn + lift * (curl + twist * Math.sqrt(u)) + root * cos(PI * turn);
      x += length / steps * cos(angle);
      y -= length / steps * sin(angle) * (near ? .79 : .72);
      points.push({ x, y, angle });
    }
    return points;
  }

  function sheet(turn, time) {
    const front = edge(true, turn, time);
    const back = edge(false, turn, time);
    const lift = sin(turn * PI);
    ctx.save();
    ctx.globalAlpha = Math.min(1, lift * 6);
    // Contact shadow follows the sheet across the gutter.
    const x = 1270 + 216 * cos(PI * turn);
    const shadow = ctx.createRadialGradient(x, 743, 0, x, 743, 220);
    shadow.addColorStop(0, 'rgba(84,31,3,.48)');
    shadow.addColorStop(1, 'rgba(90,32,0,0)');
    ctx.save();
    ctx.globalAlpha *= .6 * lift;
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.moveTo(1272, 794);
    ctx.bezierCurveTo(1290, 747, 1450, 766, 1640, 760);
    ctx.lineTo(1550, 709);
    ctx.quadraticCurveTo(1280, 694, 1268, 726);
    ctx.bezierCurveTo(1245, 691, 1110, 708, 950, 708);
    ctx.lineTo(860, 761);
    ctx.bezierCurveTo(1180, 766, 1240, 745, 1272, 794);
    ctx.fill();
    ctx.restore();

    // Shaded strips from fore-edge to gutter, including transmitted window light.
    for (let i = steps; i > 0; i--) {
      const a = front[i], b = back[i];
      const light = (.5 + .5 * sin(a.angle * 1.3 - .9 + i / steps * 4.2 + 2 * turn));
      const bounce = Math.min(1, i / 16);
      const shade = ctx.createLinearGradient(b.x, b.y, a.x, a.y);
      const color = l => 'hsl(' + (33 + light * 6) + ' 91% ' + l + '%)';
      shade.addColorStop(0, color(34 + light * 23 + 19 * bounce));
      shade.addColorStop(.55, color(30 + light * 23 + 15 * bounce));
      shade.addColorStop(1, color(45 + light * 15 + 22 * bounce));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(back[i-1].x, back[i-1].y);
      ctx.lineTo(front[i-1].x, front[i-1].y);
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = shade;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fill();
    }
    ctx.beginPath();
    for (const p of [...front, ...back.reverse()]) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    ctx.fillStyle = texture;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,235,175,.72)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  const cover = document.querySelector('.cover');
  const destination = cover.querySelector('.cover-destination');
  const phaseAt = seconds => (seconds + 1.82) % 5.4;
  let frame, last = -100, opening, fallback;

  function enter() {
    if (!opening) return;
    clearTimeout(fallback);
    location.assign(cover.href);
  }

  cover.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey ||
        event.shiftKey || event.defaultPrevented || reduced.matches) return;
    event.preventDefault();
    if (opening) return;
    const start = performance.now();
    const phase = phaseAt(start / 1000);
    opening = { start, phase: phase < 4.04 ? phase : 0 };
    cover.classList.add('opening');
    // Navigation still works if animations are disabled or the tab is hidden.
    fallback = setTimeout(enter, 1000);
  });
  destination.addEventListener('animationend', event => {
    if (event.animationName === 'desk-reveal') enter();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    clearTimeout(fallback);
    opening = null;
    cover.classList.remove('opening');
    restart();
  });

  function draw(now) {
    frame = 0;
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
    if (frame && now - last < 32) return;
    last = now;
    const t = reduced.matches ? 0 : now / 1000;
    ctx.setTransform(1, 0, 0, 1, -origin[0], -origin[1]);
    ctx.clearRect(...origin, canvas.width, canvas.height);
    // Complete the current turn without jumping back to the start of the leaf.
    let phase = phaseAt(t);
    if (opening) {
      const progress = Math.min(1, Math.max(0, now - opening.start) / 560);
      phase = opening.phase + (4.04 - opening.phase) * progress;
    }
    // A pair of leaves catch the same gust, then settle before the next turn.
    for (const delay of [.14, 0]) {
      const p = (phase - delay) / 3.9;
      if (p > 0 && p < 1) sheet(p * p * (3 - 2 * p), t - delay);
    }
  }
  function restart() {
    cancelAnimationFrame(frame);
    last = -100;
    draw(performance.now());
  }
  reduced.addEventListener('change', restart);
  document.addEventListener('visibilitychange', restart);
  restart();
})();
