/* ==========================================================================
   FUESLEIN FIREARMS · SITE SCRIPT
   --------------------------------------------------------------------------
   Sections in this file
     1  Helpers ............ $, escape, toast, copy, saved draft
     2  Content ............ SERVICES (text + bullet points), HERO_SLIDES
     3  Nav ................ phone menu, highlight the section you're in
     4  Hero ............... cross-fading photos, dots, scroll parallax
     5  Reveals ............ fade-in on scroll, count-up numbers, phone quote bar
     6  The work ........... load data/projects.json, filters, grid
     7  Project page ....... one build as a scrolling page + photo zoom (#p-<slug> links)
     8  Services ........... card rail + detail sheet
     9  Contact ............ fill the quote form, write the email
   The scroll story lives in js/build-story.js. The 3D Finish Lab lives in js/finish-lab.js and talks to this file with two
   browser events: "ff:lab-quote" (send build to the form) and "ff:toast".
   ========================================================================== */
(() => {
'use strict';
document.documentElement.classList.add('js');   // turns on the scroll fade-ins in styles.css

/* ---------------------------------------------------------------- 1 HELPERS */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2400);
}
async function copy(text, done = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) { toast('Select the text to copy it'); }
}
// small wrapper so private browsing (no storage) never breaks the page
const store = {
  get(k, d) { try { const v = localStorage.getItem('ff.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ff.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
window.addEventListener('ff:toast', e => toast(e.detail));
$$('.copy[data-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copy)));

/* ---------------------------------------------------------------- 2 CONTENT */
// key = the service name used in data/projects.json; label = what visitors see
const SERVICES = [
  { key: 'Cerakote', label: 'Cerakote', line: 'Theme builds, battleworn and camo.',
    cap: ['Custom theme builds', 'Battleworn', 'Multicam & Kryptek camo', 'Custom artwork', 'Two-tone & multi-color', 'Automotive, tumblers & tools'],
    text: "We're a certified Cerakote applicator specializing in theme builds, battleworn effects, camouflage and one-off artwork. Cerakote is a ceramic finish for metals, plastics, polymers and wood that adds abrasion, corrosion, chemical and impact resistance with zero maintenance. If you're not happy at pickup, we respray it free." },
  { key: 'Laser Engraving', label: 'Laser engraving', line: 'A 50-watt fiber laser, in house.',
    cap: ['Deep engraving', 'Etching & annealing', 'Laser stippling', 'Marking & branding', 'NFA engraving', 'Bulk & production runs'],
    text: 'A 50-watt fiber laser lets us deep engrave, anneal, remove coatings, change colors, vaporize polymers or lightly etch. Firearms, coins, jewelry, tumblers, tags and everything in between. We create one-off artwork for your piece, and we\'re set up for one item or a thousand.' },
  { key: 'Custom Build', label: 'Custom builds', line: 'AR and Glock, built to your budget.',
    cap: ['AR-15, AR-9 & AR-10', 'Glock platform', 'Long-range rifles', 'Home-defense pistols', 'USA-made parts', 'Sub-MOA barrels'],
    text: 'Custom builds specializing in AR and Glock platforms, from long-range rifles to home-defense pistols. We build to your budget with USA-made parts, sourced locally where possible. Every rifle barrel is guaranteed sub-MOA, and one person builds your firearm from start to finish.' },
  { key: 'Stippling', label: 'Stippling', img: 'img/site/welcome.jpg', line: 'Full Glock frame packages.',
    cap: ['Undercut & double undercut', 'Grip reduction', 'Finger-groove removal', 'Gas pedals', 'Mag release scallop', 'Magwell flare'],
    text: 'We specialize in Glock frame stippling with a complete frame package: undercuts, grip reduction, finger-groove removal, gas pedals with tilted ledges, dehorned trigger guard, mag release scallop, tapered tang and magwell flare. Many patterns and textures to choose from. Sig frames are coming soon.' },
  { key: 'Slide Work', label: 'Slide & machining', line: 'Optic cuts, porting and serrations.',
    cap: ['Optic cuts', 'Porting', 'Serrations', 'Lightening cuts', 'Texture', 'Sight install'],
    text: 'Slide cutting and optic cuts, porting, serrations, checkering, vents and added texture, plus sight installation and removal.' },
  { key: 'Gunsmithing', label: 'Gunsmithing', line: 'Glock certified armorer.',
    cap: ['Trigger jobs', 'Barrel fitting & crowning', 'Feed ramp polish', 'Scope install & lapping', 'Bore sighting', 'Safety checks'],
    text: 'General gunsmith work: trigger jobs, barrel fitting, barrel crowning, feed ramp polishing, scope installation and ring lapping, bore sighting, sling mounts, safety checks and general repair. Glock certified armorer.' },
  { key: 'Restoration', label: 'Restorations', line: 'Keep it original, or update it.',
    cap: ['Full firearm restorations', 'Keep it original', 'Or update it', 'Most items, not just firearms'],
    text: 'Full restorations, whether you want to keep a piece completely original or update a few things. We specialize in firearms and restore most other items too. Email for a quote and availability.' },
  { key: 'Plating & Anodizing', label: 'Plating & anodizing', line: 'Copper, titanium and PVD color.',
    cap: ['Copper plating', 'Titanium anodizing', 'PVD color', 'Patina effects'],
    text: 'Beyond Cerakote: copper plating, titanium anodizing and PVD color work for one-of-a-kind finishes.' },
  { key: 'Beyond Firearms', label: 'Beyond firearms', line: 'Tumblers, coins, knives and tools.',
    cap: ['Knife sharpening to 0.01 micron', 'Tumblers', 'Coins', 'Axes & tools', 'Bike frames'],
    text: 'The same coatings and laser work beyond firearms: tumblers, coins, axes, tools and bike frames. Plus mirrored-edge knife sharpening, taken through stones and films to 0.01 micron.' },
];
const svcLabel = k => (SERVICES.find(s => s.key === k) || { label: k }).label;

// Hero slides: slug from data/projects.json, graded photo in img/hero/,
// fx/fy = the point the slow zoom pushes toward (percent), kx/ky = drift direction
const HERO_SLIDES = [
  { slug: 'beautiful-1911-build',          fx: 30, fy: 50, kx: '1.5%',  ky: '.5%' },
  { slug: 'navy-blue-and-gold-scroll',     fx: 60, fy: 45, kx: '-1.5%', ky: '1%' },
  { slug: 'insane-steam-punk-glock-build', fx: 55, fy: 45, kx: '1%',    ky: '-.8%' },
  { slug: 'piece-of-art',                  fx: 45, fy: 50, kx: '-1%',   ky: '.6%' },
  { slug: 'classy-shotgun',                fx: 55, fy: 40, kx: '1.6%',  ky: '0%' },
  { slug: 'barbor',                        fx: 50, fy: 45, kx: '-1.2%', ky: '-.6%' },
];
const heroSrc = slug => ({ s: `img/hero/${slug}-1280.jpg`, l: `img/hero/${slug}-2400.jpg` });

/* ---------------------------------------------------------------- 3 NAV */
const menu = $('#menu'), menuBtn = $('#menuBtn');
function setMenu(open, refocus) {
  if (open === !menu.hidden) return;
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) menu.querySelector('a').focus(); else if (refocus) menuBtn.focus();
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
$$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false, true); });
matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

// highlight the nav link for the section on screen
const SPY = ['work', 'services', 'finish-lab', 'process', 'about', 'faq', 'contact'];
const spyLinks = $$('.nav-links a');
const spy = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    spyLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + en.target.id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
SPY.forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });
new IntersectionObserver(([en]) => { if (en.isIntersecting) spyLinks.forEach(a => a.classList.remove('on')); }, { threshold: 0.3 }).observe($('#hero'));

/* ---------------------------------------------------------------- 4 HERO */
function hero() {
  const slides = HERO_SLIDES.map(h => ({ ...h, p: P.find(p => p.slug === h.slug) })).filter(h => h.p);
  if (!slides.length) return;
  $('#heroMedia').innerHTML = slides.map((h, i) => {
    const src = heroSrc(h.slug);
    return `<figure class="${i ? '' : 'on'}" style="--fx:${h.fx}%;--fy:${h.fy}%;--kx:${h.kx};--ky:${h.ky}">
      <img src="${src.l}" srcset="${src.s} 1280w, ${src.l} 2400w" sizes="100vw" alt="${esc(h.p.title)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></figure>`;
  }).join('');
  $('#heroDots').innerHTML = slides.map((h, i) => `<button type="button" aria-label="${esc(h.p.title)}" aria-current="${!i}"></button>`).join('');
  const figs = $$('#heroMedia figure'), dots = $$('#heroDots button'), now = $('#heroNow');
  const DURATION = 6500;
  let i = 0, timer = null, heroOn = true;

  const label = () => { $('#heroTitle').textContent = slides[i].p.title; };
  function show(k) {
    const next = (k + slides.length) % slides.length;
    if (next === i) return;
    figs[i].classList.remove('on'); dots[i].setAttribute('aria-current', 'false');
    i = next;
    figs[i].classList.add('on'); dots[i].setAttribute('aria-current', 'true');
    now.classList.add('fade'); setTimeout(() => { label(); now.classList.remove('fade'); }, 400);
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    if (!reduceMotion && heroOn && !document.hidden) timer = setTimeout(() => show(i + 1), DURATION);
  }
  label();
  dots.forEach((d, k) => d.addEventListener('click', () => show(k)));
  now.addEventListener('click', () => openP(slides[i].slug));
  // pause while the hero is off screen or the tab is hidden
  new IntersectionObserver(([en]) => { heroOn = en.isIntersecting; schedule(); }).observe($('#hero'));
  document.addEventListener('visibilitychange', schedule);
  schedule();

  // parallax: as you scroll, the photo drifts slower than the page and the headline lifts away
  if (!reduceMotion) {
    const media = $('#heroMedia'), copyEl = $('.hero-in'), foot = $('.hero-foot');
    let ticking = false;
    const move = () => {
      ticking = false;
      const h = $('#hero').offsetHeight, y = Math.min(scrollY, h);
      const k = y / h;
      media.style.transform = `translate3d(0, ${(y * 0.42).toFixed(1)}px, 0) scale(${(1 + k * 0.08).toFixed(3)})`;
      copyEl.style.transform = `translate3d(0, ${(y * 0.18).toFixed(1)}px, 0)`;
      copyEl.style.opacity = Math.max(0, 1 - k * 1.6).toFixed(3);
      foot.style.opacity = Math.max(0, 1 - k * 3).toFixed(3);
    };
    addEventListener('scroll', () => { if (!ticking && scrollY < innerHeight * 1.3) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
  }
}
const specLine = p => [...new Set([p.platform, p.brand, p.caliber].filter(Boolean))].join(' · ');

/* ---------------------------------------------------------------- 5 REVEALS */
const revealer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach(el => revealer.observe(el));

// numbers in the strip under the hero count up the first time they come into view
const counter = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  counter.unobserve(e.target);
  const el = e.target, to = +el.dataset.count, from = +(el.dataset.from || 0), suffix = el.dataset.suffix || '';
  if (reduceMotion) return;
  const t0 = performance.now(), dur = 1400;
  (function tick(now) {
    const k = Math.min(1, (now - t0) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
    el.textContent = v + suffix;
    if (k < 1) requestAnimationFrame(tick);
  })(t0);
}), { threshold: 0.6 });
$$('[data-count]').forEach(el => counter.observe(el));

// phone quote bar: shows after the hero, hides while the contact form is on screen
{
  const bar = $('#quoteBar'); let pastHero = false, atContact = false;
  const set = () => { const on = pastHero && !atContact; bar.classList.toggle('show', on); bar.setAttribute('aria-hidden', String(!on)); bar.tabIndex = on ? 0 : -1; };
  new IntersectionObserver(([e]) => { pastHero = !e.isIntersecting; set(); }, { threshold: 0.1 }).observe($('#hero'));
  new IntersectionObserver(([e]) => { atContact = e.isIntersecting; set(); }, { threshold: 0.05 }).observe($('#contact'));
}

/* ---------------------------------------------------------------- 6 THE WORK */
let P = [];          // all projects, in featured order
let LAST = [];       // projects currently shown (for next/prev in the viewer)
const F = { q: '', svc: new Set(), platform: '', brand: '', caliber: '', sort: 'featured', shown: 24 };

fetch('data/projects.json')
  .then(r => r.json())
  .then(d => { P = d; $('#statBuilds').textContent = P.length; $('#statBuilds').dataset.count = P.length; hero(); filters(); services(); route(); })
  .catch(() => { $('#grid').innerHTML = '<p class="lede">The gallery couldn\'t load. Refresh to try again.</p>'; });

// count how often each value appears, most common first
function options(key) {
  const m = new Map(); P.forEach(p => { if (p[key]) m.set(p[key], (m.get(p[key]) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function filters() {
  const select = (id, key) => {
    $(id).innerHTML = `<option value="">All</option>` + options(key).map(([v, n]) => `<option value="${esc(v)}">${esc(v)} (${n})</option>`).join('');
    $(id).addEventListener('change', e => { F[key] = e.target.value; F.shown = 24; render(); });
  };
  select('#fPlatform', 'platform'); select('#fBrand', 'brand'); select('#fCaliber', 'caliber');
  const count = k => P.filter(p => p.services.includes(k)).length;
  $('#fService').innerHTML = `<button class="chip on" data-k="" type="button">All</button>` +
    SERVICES.filter(s => count(s.key)).map(s => `<button class="chip" data-k="${esc(s.key)}" type="button">${s.label}</button>`).join('');
  $('#fService').addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    const k = c.dataset.k; if (!k) F.svc.clear(); else F.svc.has(k) ? F.svc.delete(k) : F.svc.add(k);
    F.shown = 24; render();
  });
  $('#q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); F.shown = 24; render(); });
  $('#sort').addEventListener('change', e => { F.sort = e.target.value; render(); });
  $('#clear').addEventListener('click', clearFilters); $('#clear2').addEventListener('click', clearFilters);
  $('#more').addEventListener('click', () => { F.shown += 24; render(); });
  $('#moreFilters').addEventListener('click', e => {
    const open = $('#filterPanel').hidden;
    $('#filterPanel').hidden = !open; e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('#grid').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openP(c.dataset.slug); });
  render();
}
function setFilters({ svc = [], platform = '' } = {}) {
  F.q = ''; F.svc = new Set(svc); F.platform = platform; F.brand = F.caliber = ''; F.shown = 24;
  $('#q').value = ''; $('#fPlatform').value = platform; $('#fBrand').value = ''; $('#fCaliber').value = '';
  render();
}
function clearFilters() { setFilters(); }
function matches() {
  let r = P.filter(p =>
    (!F.svc.size || [...F.svc].every(k => p.services.includes(k))) &&
    (!F.platform || p.platform === F.platform) && (!F.brand || p.brand === F.brand) && (!F.caliber || p.caliber === F.caliber) &&
    (!F.q || p.search.includes(F.q)));
  if (F.sort === 'az') r = [...r].sort((a, b) => a.title.localeCompare(b.title));
  if (F.sort === 'photos') r = [...r].sort((a, b) => b.photos - a.photos);
  return r;
}
function render() {
  const r = matches(); LAST = r;
  $$('#fService .chip').forEach(c => c.classList.toggle('on', c.dataset.k ? F.svc.has(c.dataset.k) : !F.svc.size));
  $('#clear').hidden = !(F.q || F.svc.size || F.platform || F.brand || F.caliber);
  $('#moreFilters').classList.toggle('active', !!(F.platform || F.brand || F.caliber || F.sort !== 'featured'));
  $('#count').textContent = r.length === P.length ? `${P.length} builds` : `${r.length} of ${P.length} builds`;
  $('#empty').hidden = !!r.length;
  $('#grid').innerHTML = r.slice(0, F.shown).map(card).join('');
  $('#more').hidden = r.length <= F.shown;
}
const ffNo = p => 'FF-' + String(P.indexOf(p) + 1).padStart(3, '0');   // reference number in quote emails
function card(p) {
  const sub = [svcLabel(p.services[0]), specLine(p)].filter(Boolean).join(' · ');
  return `<button class="card" data-slug="${p.slug}" type="button">
    <div class="ph"><img src="${p.images[0]}" alt="" loading="lazy">${p.images[1] ? `<img class="alt" src="${p.images[1]}" alt="" loading="lazy">` : ''}</div>
    <div class="ct"><h3>${esc(p.title)}</h3><span class="spec">${esc(sub)}</span></div></button>`;
}

/* ---------------------------------------------------------------- 7 PROJECT PAGE */
// One build as its own scrolling page: hero photo, details, every photo, then the next build.
let cur = null, lastFocus = null, pushedByUs = false;
const photoIn = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); photoIn.unobserve(e.target); } }), { root: $('#modal'), rootMargin: '0px 0px -6% 0px' });
const listOf = p => (LAST.includes(p) ? LAST : P);
const neighbour = (p, d) => { const list = listOf(p), k = list.indexOf(p); return list[(k + d + list.length) % list.length]; };

function openP(slug, fromHash) {
  const p = P.find(x => x.slug === slug); if (!p) return;
  if ($('#modal').hidden) lastFocus = document.activeElement;
  cur = p;
  const list = listOf(p);
  $('#mIdx').textContent = `${list.indexOf(p) + 1} of ${list.length}`;
  $('#mEyebrow').textContent = p.services.map(svcLabel).join(' · ');
  $('#mTitle').textContent = p.title;
  $('#mBlurb').textContent = p.blurb || ''; $('#mBlurb').hidden = !p.blurb;
  const rows = [['Platform', p.platform], ['Brand', p.brand], ['Caliber', p.caliber], ['Finish', (p.finish || []).join(', ')], ['Photos', String(p.images.length)]].filter(r => r[1]);
  $('#mSpecs').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
  // hero: the first photo, sharp in front of a blurred copy of itself
  $('#mImg').src = $('#mHeroBg').src = p.images[0];
  $('#mImg').alt = `${p.title}, photo 1 of ${p.images.length}`;
  // the rest of the photos, in two columns that keep each photo's own shape
  $('#mPhotos').innerHTML = p.images.slice(1).map((u, i) => `<figure data-i="${i + 1}"><img src="${u}" alt="${esc(p.title)}, photo ${i + 2} of ${p.images.length}" loading="lazy"></figure>`).join('');
  $('#mPhotos').hidden = p.images.length < 2;
  $$('#mPhotos figure').forEach(fig => photoIn.observe(fig));
  // next build card
  const nx = neighbour(p, 1);
  $('#mNextCard').innerHTML = `<span class="in"><img src="${nx.images[0]}" alt="" loading="lazy"><span class="t"><small>Next build</small><strong>${esc(nx.title)}</strong></span></span>`;
  $('#mNextCard').dataset.slug = nx.slug;
  $('#modal').hidden = false; document.body.style.overflow = 'hidden'; $('#modal').scrollTop = 0;
  if (!fromHash && location.hash !== '#p-' + p.slug) {
    // first build opened adds one history entry (so Back closes the page); moving between builds replaces it
    if (pushedByUs) history.replaceState(null, '', '#p-' + p.slug);
    else { history.pushState(null, '', '#p-' + p.slug); pushedByUs = true; }
  }
  $('#mClose').focus({ preventScroll: true });
}
function closeP() {
  closeZoom();
  $('#modal').hidden = true; document.body.style.overflow = ''; cur = null;
  if (location.hash.startsWith('#p-')) history.replaceState(null, '', '#work');
  pushedByUs = false;
  lastFocus?.focus?.({ preventScroll: true });
}
const stepP = d => openP(neighbour(cur, d).slug);
$('#mClose').addEventListener('click', closeP);
$('#mPrevP').addEventListener('click', () => stepP(-1)); $('#mNextP').addEventListener('click', () => stepP(1));
$('#mNextCard').addEventListener('click', e => openP(e.currentTarget.dataset.slug));
$('#mAsk').addEventListener('click', () => { const p = cur; closeP(); prefillFromProject(p); goTo('contact'); });
$('#mMoreLike').addEventListener('click', () => { const p = cur; closeP(); setFilters({ svc: [p.services[0]], platform: p.platform || '' }); goTo('work'); });
// share: the phone's share sheet where there is one, otherwise copy the link
$('#mShare').addEventListener('click', async () => {
  const url = location.href.split('#')[0] + '#p-' + cur.slug;
  if (navigator.share) { try { await navigator.share({ title: cur.title + ' · Fueslein Firearms', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(url, 'Link copied');
});

// photo zoom
let zi = 0;
function openZoom(i) {
  zi = (i + cur.images.length) % cur.images.length;
  $('#zImg').src = cur.images[zi]; $('#zImg').alt = `${cur.title}, photo ${zi + 1} of ${cur.images.length}`;
  $('#zN').textContent = `${zi + 1} / ${cur.images.length}`;
  const many = cur.images.length > 1; $('#zPrev').hidden = $('#zNext').hidden = !many;
  if ($('#zoom').hidden) { $('#zoom').hidden = false; $('#zClose').focus(); }
}
function closeZoom() { if ($('#zoom').hidden) return; $('#zoom').hidden = true; $('#mClose').focus({ preventScroll: true }); }
$('#mImg').addEventListener('click', () => openZoom(0));
$('#mPhotos').addEventListener('click', e => { const fig = e.target.closest('figure'); if (fig) openZoom(+fig.dataset.i); });
$('#zClose').addEventListener('click', closeZoom);
$('#zPrev').addEventListener('click', () => openZoom(zi - 1)); $('#zNext').addEventListener('click', () => openZoom(zi + 1));
$('#zoom').addEventListener('click', e => { if (e.target === e.currentTarget) closeZoom(); });
let touchX = null;
$('#zoom').addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
$('#zoom').addEventListener('touchend', e => { if (touchX == null) return; const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 40) openZoom(zi + (dx < 0 ? 1 : -1)); touchX = null; });

document.addEventListener('keydown', e => {
  if ($('#modal').hidden) return;
  if (!$('#zoom').hidden) {
    if (e.key === 'Escape') closeZoom(); if (e.key === 'ArrowRight') openZoom(zi + 1); if (e.key === 'ArrowLeft') openZoom(zi - 1);
    if (e.key === 'Tab') trap(e, '#zoom');
    return;
  }
  if (e.key === 'Escape') closeP(); if (e.key === 'ArrowRight') stepP(1); if (e.key === 'ArrowLeft') stepP(-1);
  if (e.key === 'Tab') trap(e, '#modal');
});
// links like #p-floral-glock open that build directly
function route() {
  const h = location.hash;
  if (h.startsWith('#p-')) openP(h.slice(3), true);
  else if (!$('#modal').hidden) { closeZoom(); $('#modal').hidden = true; document.body.style.overflow = ''; cur = null; pushedByUs = false; lastFocus?.focus?.({ preventScroll: true }); }
}
addEventListener('hashchange', route);

/* ---------------------------------------------------------------- 8 SERVICES */
const PLUS = '<svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 1v12M1 7h12"/></svg>';
let sheetFocus = null;
function services() {
  const count = k => P.filter(p => p.services.includes(k)).length;
  const image = s => s.img || (P.find(p => p.svcHero === s.key) || P.find(p => p.services[0] === s.key) || P[0]).images[0];
  const rail = $('#svcRail');
  rail.innerHTML = SERVICES.map((s, i) => `<button class="svc-card" data-i="${i}" type="button" aria-haspopup="dialog">
    <img src="${image(s)}" alt="" loading="lazy">
    <span class="t"><small>${esc(s.label)}</small><h3>${esc(s.line)}</h3></span>
    <span class="plus" aria-hidden="true">${PLUS}</span></button>`).join('');
  rail.addEventListener('click', e => { const c = e.target.closest('.svc-card'); if (c) openSheet(+c.dataset.i); });

  // arrow buttons scroll the rail one card at a time
  const step = () => (rail.querySelector('.svc-card')?.offsetWidth || 320) + 20;
  $('#svcPrev').addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
  $('#svcNext').addEventListener('click', () => rail.scrollBy({ left: step(), behavior: reduceMotion ? 'auto' : 'smooth' }));
  const arrows = () => { $('#svcPrev').disabled = rail.scrollLeft < 8; $('#svcNext').disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8; };
  rail.addEventListener('scroll', arrows, { passive: true }); addEventListener('resize', arrows); arrows();

  function openSheet(i) {
    const s = SERVICES[i], n = count(s.key);
    sheetFocus = document.activeElement;
    $('#ssImg').src = image(s); $('#ssImg').alt = `${s.label} work`;
    $('#ssTitle').textContent = s.label;
    $('#ssText').textContent = s.text;
    $('#ssCaps').innerHTML = s.cap.map(c => `<li>${esc(c)}</li>`).join('');
    $('#ssActs').innerHTML = `<a class="pill" href="#contact" data-ask="${esc(s.key)}">Get a quote</a>` +
      (n ? `<button class="more" data-see="${esc(s.key)}" type="button">See ${n} build${n > 1 ? 's' : ''}</button>` : '');
    $('#svcSheet').hidden = false; document.body.style.overflow = 'hidden'; $('#svcSheet').scrollTop = 0;
    $('#ssClose').focus();
  }
  $('#ssClose').addEventListener('click', () => closeSheet(true));
  $('#svcSheet').addEventListener('click', e => {
    if (e.target === e.currentTarget) return closeSheet(true);   // click outside the card
    const see = e.target.closest('[data-see]');
    if (see) { closeSheet(); setFilters({ svc: [see.dataset.see] }); goTo('work'); }
    const ask = e.target.closest('[data-ask]');
    if (ask) { e.preventDefault(); closeSheet(); showForm(); checkServices([ask.dataset.ask]); saveDraft(); goTo('contact'); }
  });
  document.addEventListener('keydown', e => {
    if ($('#svcSheet').hidden) return;
    if (e.key === 'Escape') closeSheet(true);
    if (e.key === 'Tab') trap(e, '#svcSheet');
  });
  $('#qSvc').innerHTML = SERVICES.map((s, i) => `<label><input type="checkbox" id="qs${i}" value="${esc(s.key)}">${s.label}</label>`).join('');
  restoreDraft();
}
function closeSheet(refocus) {
  $('#svcSheet').hidden = true; document.body.style.overflow = '';
  if (refocus) sheetFocus?.focus?.({ preventScroll: true });
}
// keep keyboard focus inside an open dialog
function trap(e, root) {
  const f = $$(`${root} button, ${root} a[href]`).filter(el => !el.hidden && el.offsetParent !== null);
  if (!f.length) return;
  if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
}

/* ---------------------------------------------------------------- 9 CONTACT */
const FIELDS = ['qName', 'qReach', 'qGun', 'qCal', 'qMsg'];
// scroll to a section even when the address already ends in that #id
function goTo(id) {
  const el = document.getElementById(id); if (!el) return;
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}
// if a finished request is showing, flip back to the editable form
function showForm() { if ($('#quote').hidden) { $('#quoteDone').hidden = true; $('#quote').hidden = false; } }
function checkServices(keys) { $$('#qSvc input').forEach(c => { if (keys.includes(c.value)) c.checked = true; }); }
function prefillFromProject(p) {
  showForm();
  $('#qGun').value = [...new Set([p.brand, p.platform].filter(Boolean))].join(' ');
  $('#qCal').value = p.caliber || '';
  $('#qMsg').value = `I'd like something like your "${p.title}" project (${ffNo(p)}).\n\n`;
  $$('#qSvc input').forEach(c => { c.checked = p.services.includes(c.value); });
  saveDraft();
}
// the 3D Finish Lab sends its build sheet here
window.addEventListener('ff:lab-quote', e => {
  const b = e.detail;
  if (!$('#qSvc input')) return;
  showForm();
  checkServices(b.engraving ? ['Cerakote', 'Laser Engraving'] : ['Cerakote']);
  if (!$('#qGun').value) $('#qGun').value = b.model;
  $('#qMsg').value = b.text + '\n\n';
  saveDraft(); toast('Build added to your work order');
  goTo('contact');
  setTimeout(() => $('#qName').focus({ preventScroll: true }), 700);
});
function saveDraft() { const d = { svc: $$('#qSvc input:checked').map(c => c.value) }; FIELDS.forEach(id => { d[id] = $('#' + id).value; }); store.set('draft', d); }
function restoreDraft() {
  const d = store.get('draft', null); if (!d) return;
  FIELDS.forEach(id => { if (d[id] && !$('#' + id).value) $('#' + id).value = d[id]; });
  (d.svc || []).forEach(v => { const c = $$('#qSvc input').find(x => x.value === v); if (c) c.checked = true; });
}
$('#quote').addEventListener('input', saveDraft);
$('#quote').addEventListener('submit', e => {
  e.preventDefault();
  $$('.fld .err').forEach(x => x.remove());
  const required = [['qName', 'Add your name.'], ['qReach', 'Add a phone number or email so we can reply.'], ['qMsg', 'Tell us a little about the project.']];
  let ok = true;
  required.forEach(([id, m]) => { if (!$('#' + id).value.trim()) { ok = false; $('#' + id).insertAdjacentHTML('afterend', `<span class="err">${m}</span>`); } });
  if (!ok) { $('#quote .err').previousElementSibling.focus(); return; }
  const svcs = $$('#qSvc input:checked').map(c => svcLabel(c.value));
  const msg = `Quote request — Fueslein Firearms\n\nName: ${$('#qName').value}\nReply to: ${$('#qReach').value}\nServices: ${svcs.join(', ') || 'Not sure yet'}\nFirearm/item: ${$('#qGun').value || '—'}\nCaliber: ${$('#qCal').value || '—'}\n\n${$('#qMsg').value.trim()}`;
  const mail = `mailto:FuesleinFirearms@gmail.com?subject=${encodeURIComponent('Quote request — ' + ($('#qGun').value || svcs[0] || 'project'))}&body=${encodeURIComponent(msg)}`;
  // show the finished request in place of the form (the form stays in the page, just hidden)
  const form = $('#quote'), done = $('#quoteDone');
  done.innerHTML = `<h3>Ready to send.</h3>
    <p>Copy it into an email to <strong>FuesleinFirearms@gmail.com</strong>, or open it in your email app. Attach photos if you have them.</p>
    <pre>${esc(msg)}</pre>
    <div class="ctas"><a class="pill" href="${mail}">Open in email</a><button class="pill ghost" type="button" id="qCopy">Copy request</button><button class="link" type="button" id="qEdit">Edit</button><button class="link" type="button" id="qNew">Start over</button></div>`;
  form.hidden = true; done.hidden = false;
  done.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  $('#qCopy').addEventListener('click', () => copy(msg));
  $('#qEdit').addEventListener('click', () => { done.hidden = true; form.hidden = false; $('#qMsg').focus(); });
  $('#qNew').addEventListener('click', () => {
    form.reset(); store.set('draft', null); done.hidden = true; form.hidden = false; $('#qName').focus(); toast('Form cleared');
  });
});
})();
