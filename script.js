(() => {
  const nav = document.querySelector('.nav');
  const paper = document.querySelector('.section-wrap');
  const setNav = () => nav.classList.toggle('on-paper', paper.getBoundingClientRect().top < 72);
  setNav();
  window.addEventListener('scroll', setNav, { passive: true });
  window.addEventListener('resize', setNav);

  // Replay on each visit from either direction, without hiding unobserved content.
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && !entry.target.matches(':target')) {
          entry.target.classList.add('in-view');
        }
      }
    });
    // The rise starts up to 38px below its final position. Leave room for
    // that movement so the animation cannot trigger its own reset.
    const reset = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) entry.target.classList.remove('in-view');
      }
    }, { rootMargin: '0px 0px 40px' });
    document.querySelectorAll([
      '.film-copy', '.section-label', '.about-grid > div', '.facts > div',
      '.section-heading', '.strength', '.tool-strip', '.contact-inner > *',
      '.drama-steps li', '.study-heading', 'figure'
    ].join(',')).forEach(item => {
      reveal.observe(item);
      reset.observe(item);
    });
  }

  const work = document.querySelector('#work');
  if (!work) return;
  if (!location.hash && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    document.body.classList.add('arriving');
  }

  const films = [
    { name: '雪夜', src: 'motion/1-avc.mp4' },
    { name: '霓虹街头', src: 'motion/2-avc.mp4' },
    { name: '夏日草坡', src: 'motion/3.mp4' },
    { name: '图书馆窗前', src: 'motion/4.mp4', detail: 'ai-short-drama.html#study-04' }
  ];
  const poster = work.querySelector('.still');
  const details = work.querySelector('#details');
  const dialog = work.querySelector('#player');
  const video = dialog.querySelector('video');
  const pad = n => String(n).padStart(2, '0');
  let current = films.length - 1;

  function select(index) {
    current = (index + films.length) % films.length;
    const film = films[current];
    poster.src = 'assets/cinema/film-' + (current + 1) + '.webp';
    work.classList.toggle('vertical', current === 2);
    work.querySelector('#film-name').textContent = film.name;
    work.querySelector('#counter').textContent = pad(current + 1) + ' / ' + pad(films.length);
    details.textContent = film.detail ? '查看分镜 ↗' : '制作详情 ↗';
    details.href = film.detail || 'ai-short-drama.html';
  }

  function play() {
    const film = films[current];
    dialog.querySelector('#playing').textContent = film.name;
    video.src = film.src;
    video.setAttribute('aria-label', film.name);
    dialog.showModal();
    // Some browsers require another tap. Native video controls stay available.
    video.play().catch(() => {});
  }

  dialog.querySelector('#close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
  });
  window.addEventListener('pagehide', () => {
    if (dialog.open) dialog.close();
    video.pause();
  });

  work.querySelector('#play').addEventListener('click', play);
  work.querySelector('#prev').addEventListener('click', () => select(current - 1));
  work.querySelector('#next').addEventListener('click', () => select(current + 1));

  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.metaKey || event.ctrlKey) return;
    const rect = work.getBoundingClientRect();
    if (rect.top > innerHeight / 2 || rect.bottom < innerHeight / 2) return;
    if (event.key === 'ArrowRight') select(current + 1);
    if (event.key === 'ArrowLeft') select(current - 1);
  });
  let start;
  work.addEventListener('touchstart', e => {
    start = !dialog.open && e.touches.length === 1 ? e.touches[0] : null;
  }, { passive: true });
  work.addEventListener('touchend', e => {
    if (!start || dialog.open) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5)) select(current + (dx < 0 ? 1 : -1));
    start = null;
  });

  // Keep play() in the click handler so browsers allow playback with sound.
  const photo = document.querySelector('.print-library');
  photo.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(3);
    history.pushState(null, '', '#work');
    work.scrollIntoView({ behavior: 'instant' });
    work.querySelector('#play').focus({ preventScroll: true });
    play();
  });
  function deepLink() {
    if (location.hash !== '#motion-study-04') return;
    select(3);
    work.scrollIntoView({ behavior: 'instant' });
    play();
  }
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
    deepLink();
  });
  deepLink();
})();
