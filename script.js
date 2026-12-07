// Gentle reveal on scroll; all content remains readable when motion is disabled.
const revealItems=document.querySelectorAll('.project-card,.strength,.about-grid,.contact-inner');
if('IntersectionObserver' in window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target)}}),{threshold:.12});revealItems.forEach(item=>{item.classList.add('reveal');observer.observe(item)})}

// Subtle depth: background layers drift slowly while cards and hero objects move slightly faster.
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches) return;
  const backdrops = [...document.querySelectorAll('.hero-visual, .project-art, .contact-inner')];
  backdrops.forEach((host, index) => {
    const layer = document.createElement('span');
    layer.className = 'parallax-wash';
    layer.setAttribute('aria-hidden', 'true');
    layer.dataset.speed = index % 2 ? '0.10' : '0.14';
    host.prepend(layer);
  });
  const foreground = [...document.querySelectorAll('.visual-object, .data-glass, .beauty-orb, .field-sun, .field-block, .project-card')];
  foreground.forEach((item, index) => { item.dataset.parallax = index % 3 === 0 ? '1.07' : '1.045'; });
  const all = [...backdrops.map(el => el.querySelector('.parallax-wash')), ...foreground];
  let frame = 0;
  const paint = () => {
    frame = 0;
    const mid = window.innerHeight * 0.52;
    all.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -100 || rect.top > window.innerHeight + 100) return;
      const speed = Number(el.dataset.speed || el.dataset.parallax || 1);
      const delta = (mid - (rect.top + rect.height / 2)) * (1 - speed);
      el.style.setProperty('--parallax-y', Math.max(-34, Math.min(34, delta)) + 'px');
    });
  };
  const requestPaint = () => { if (!frame) frame = requestAnimationFrame(paint); };
  window.addEventListener('scroll', requestPaint, {passive:true});
  window.addEventListener('resize', requestPaint);
  reduceMotion.addEventListener?.('change', event => { if (event.matches) { window.removeEventListener('scroll', requestPaint); all.forEach(el => el.style.removeProperty('--parallax-y')); } });
  requestPaint();
})();

// Highlight the navigation item for the section currently crossing the reading line.
(() => {
  const nav = document.querySelector('.nav');
  if (!nav) return;
  const links = [...nav.querySelectorAll('nav a[href^="#"]')];
  const sections = links.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  let raf = 0;
  const update = () => {
    raf = 0;
    const line = nav.getBoundingClientRect().bottom + Math.min(105, window.innerHeight * 0.12);
    let active = sections.find(section => { const r = section.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
    if (!active && window.scrollY < 80) active = null;
    links.forEach(link => {
      const selected = active && link.getAttribute('href') === '#' + active.id;
      link.classList.toggle('is-active', Boolean(selected));
      if (selected) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
    });
  };
  const requestUpdate = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener('scroll', requestUpdate, {passive:true});
  window.addEventListener('resize', requestUpdate);
  nav.querySelectorAll('nav a[href^="#"]').forEach(link => link.addEventListener('click', () => requestAnimationFrame(update)));
  requestUpdate();
})();

document.querySelectorAll('#motion video').forEach(player => {
  player.addEventListener('play', () => {
    document.querySelectorAll('#motion video').forEach(other => {
      if (other !== player) other.pause();
    });
  });
});
