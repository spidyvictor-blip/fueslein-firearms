/* ==========================================================================
   FUESLEIN FIREARMS · SITE SCRIPT
   --------------------------------------------------------------------------
   Sections in this file
     1  Helpers ............ $, escape, toast, copy, saved draft
     2  Content ............ SERVICES (text + bullet points), HERO_SLIDES
     3  Header ............. mobile menu, highlight the section you're in, side rail
     4  Hero ............... slideshow, build card, parallax
     5  Ticker + reveals ... tape strip words, fade-in on scroll
     6  The work ........... load data/projects.json, filters, grid
     7  Project viewer ..... full-screen photos for one build (#p-<slug> links)
     8  Services ........... list + detail panel
     9  Contact ............ fill the work order, write the email
   The 3D Finish Lab lives in js/finish-lab.js and talks to this file with two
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
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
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
  { key: 'Cerakote', label: 'Cerakote',
    cap: ['Custom theme builds', 'Battleworn', 'Multicam & Kryptek camo', 'Custom artwork', 'Two-tone & multi-color', 'Automotive, tumblers & tools'],
    text: "We're a certified Cerakote applicator specializing in theme builds, battleworn effects, camouflage and one-off artwork. Cerakote is a ceramic finish for metals, plastics, polymers and wood that adds abrasion, corrosion, chemical and impact resistance with zero maintenance. If you're not happy at pickup, we respray it free." },
  { key: 'Laser Engraving', label: 'Laser engraving',
    cap: ['Deep engraving', 'Etching & annealing', 'Laser stippling', 'Marking & branding', 'NFA engraving', 'Bulk & production runs'],
    text: 'A 50-watt fiber laser lets us deep engrave, anneal, remove coatings, change colors, vaporize polymers or lightly etch. Firearms, coins, jewelry, tumblers, tags and everything in between. We create one-off artwork for your piece, and we\'re set up for one item or a thousand.' },
  { key: 'Custom Build', label: 'Custom builds',
    cap: ['AR-15, AR-9 & AR-10', 'Glock platform', 'Long-range rifles', 'Home-defense pistols', 'USA-made parts', 'Sub-MOA barrels'],
    text: 'Custom builds specializing in AR and Glock platforms, from long-range rifles to home-defense pistols. We build to your budget with USA-made parts, sourced locally where possible. Every rifle barrel is guaranteed sub-MOA, and one person builds your firearm from start to finish.' },
  { key: 'Stippling', label: 'Stippling', img: 'img/site/welcome.jpg',
    cap: ['Undercut & double undercut', 'Grip reduction', 'Finger-groove removal', 'Gas pedals', 'Mag release scallop', 'Magwell flare'],
    text: 'We specialize in Glock frame stippling with a complete frame package: undercuts, grip reduction, finger-groove removal, gas pedals with tilted ledges, dehorned trigger guard, mag release scallop, tapered tang and magwell flare. Many patterns and textures to choose from. Sig frames are coming soon.' },
  { key: 'Slide Work', label: 'Slide & machining',
    cap: ['Optic cuts', 'Porting', 'Serrations', 'Lightening cuts', 'Texture', 'Sight install'],
    text: 'Slide cutting and optic cuts, porting, serrations, checkering, vents and added texture, plus sight installation and removal.' },
  { key: 'Gunsmithing', label: 'Gunsmithing',
    cap: ['Trigger jobs', 'Barrel fitting & crowning', 'Feed ramp polish', 'Scope install & lapping', 'Bore sighting', 'Safety checks'],
    text: 'General gunsmith work: trigger jobs, barrel fitting, barrel crowning, feed ramp polishing, scope installation and ring lapping, bore sighting, sling mounts, safety checks and general repair. Glock certified armorer.' },
  { key: 'Restoration', label: 'Restorations',
    cap: ['Full firearm restorations', 'Keep it original', 'Or update it', 'Most items, not just firearms'],
    text: 'Full restorations, whether you want to keep a piece completely original or update a few things. We specialize in firearms and restore most other items too. Email for a quote and availability.' },
  { key: 'Plating & Anodizing', label: 'Plating & anodizing',
    cap: ['Copper plating', 'Titanium anodizing', 'PVD color', 'Patina effects'],
    text: 'Beyond Cerakote: copper plating, titanium anodizing and PVD color work for one-of-a-kind finishes.' },
  { key: 'Beyond Firearms', label: 'Beyond firearms',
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

/* ---------------------------------------------------------------- 3 HEADER */
const drawer = $('#drawer');
$('#menuBtn').addEventListener('click', () => { drawer.hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); $('#drawerX').focus(); });
const closeDrawer = (refocus) => { if (drawer.hidden) return; drawer.hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); if (refocus) $('#menuBtn').focus(); };
$('#drawerX').addEventListener('click', () => closeDrawer(true));
$$('#drawer a').forEach(a => a.addEventListener('click', () => closeDrawer(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(true); });

// highlight the menu link + rail tick for the section on screen
const SPY = ['work', 'services', 'finish-lab', 'process', 'about', 'faq', 'contact'];
const spyLinks = $$('.nav a, .rail a');
const spy = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const id = en.target.id;
    spyLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
SPY.forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });
// the side rail appears once the hero is out of view
new IntersectionObserver(([en]) => {
  $('#rail').classList.toggle('show', !en.isIntersecting);
  if (en.isIntersecting) spyLinks.forEach(a => a.classList.remove('on'));
}, { threshold: 0.15 }).observe($('#hero'));

/* ---------------------------------------------------------------- 4 HERO */
function hero() {
  const slides = HERO_SLIDES.map(h => ({ ...h, p: P.find(p => p.slug === h.slug) })).filter(h => h.p);
  if (!slides.length) return;
  const media = $('#heroMedia'), card = $('#buildCard');
  media.innerHTML = slides.map((h, i) => {
    const src = heroSrc(h.slug);
    return `<figure class="slide${i ? '' : ' on'}" style="--fx:${h.fx}%;--fy:${h.fy}%;--kx:${h.kx};--ky:${h.ky}">
      <img src="${src.l}" srcset="${src.s} 1280w, ${src.l} 2400w" sizes="100vw" alt="${esc(h.p.title)}" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></figure>`;
  }).join('');
  const figs = $$('#heroMedia .slide');
  let i = 0, t0 = performance.now(), paused = false, heroOn = true;
  new IntersectionObserver(([en]) => { heroOn = en.isIntersecting; }).observe($('#hero'));
  const DURATION = 7000;

  function fillCard(h) {
    $('#bcCount').textContent = `${String(i + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    $('#bcTitle').textContent = h.p.title;
    $('#bcSpec').textContent = `FF-${String(P.indexOf(h.p) + 1).padStart(3, '0')} · ${specLine(h.p) || 'Custom work'}`;
    $('#bcTags').innerHTML = h.p.services.slice(0, 3).map((s, k) => `<span class="tag ${k ? '' : 'hot'}">${esc(svcLabel(s))}</span>`).join('');
  }
  function show(k) {
    const next = (k + slides.length) % slides.length;
    if (next === i) return;
    figs.forEach(f => f.classList.remove('prev', 'wipe'));
    figs[i].classList.replace('on', 'prev');
    i = next;
    const f = figs[i]; f.classList.add('on'); void f.offsetWidth; f.classList.add('wipe');
    // restart the slow zoom on the incoming photo
    const img = f.querySelector('img'); img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
    const scan = $('#heroScan'); scan.classList.remove('go'); void scan.offsetWidth; scan.classList.add('go');
    card.classList.add('changing');
    setTimeout(() => { fillCard(slides[i]); card.classList.remove('changing'); }, 350);
    t0 = performance.now();
  }
  fillCard(slides[0]);
  $('#bcOpen').addEventListener('click', () => openP(slides[i].slug));
  $('#bcPrev').addEventListener('click', () => show(i - 1));
  $('#bcNext').addEventListener('click', () => show(i + 1));
  card.addEventListener('mouseenter', () => { paused = true; });
  card.addEventListener('mouseleave', () => { paused = false; t0 = performance.now() - DURATION * readBar(); });
  const readBar = () => parseFloat($('#bcBar').style.width || 0) / 100;
  // progress bar + autoplay
  (function tick(now) {
    if (!paused && !document.hidden && heroOn) {
      const k = Math.min(1, (now - t0) / DURATION);
      $('#bcBar').style.width = (k * 100) + '%';
      if (k >= 1 && !reduceMotion) show(i + 1);
    } else if (!paused) t0 = now - DURATION * readBar();   // hold the bar where it was
    requestAnimationFrame(tick);
  })(performance.now());
  // gentle parallax with the mouse
  if (!reduceMotion && matchMedia('(pointer: fine)').matches) {
    $('#hero').addEventListener('pointermove', e => {
      const r = media.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      media.style.transform = `translate3d(${x * -14}px, ${y * -10}px, 0)`;
    });
  }
}
const specLine = p => [...new Set([p.platform, p.brand, p.caliber].filter(Boolean))].join(' · ');

/* ---------------------------------------------------------------- 5 TICKER + REVEALS */
const words = ['Cerakote', 'Laser engraving', 'Custom builds', 'Stippling', 'Slide milling', 'Machining', 'Restorations', 'Gunsmithing', 'FFL 07', 'Grand Haven, MI'];
$('#ticker').innerHTML = [...words, ...words].map(w => `<span>${w}</span>`).join('');
const revealer = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.reveal').forEach(el => revealer.observe(el));

/* ---------------------------------------------------------------- 6 THE WORK */
let P = [];          // all projects, in featured order
let LAST = [];       // projects currently shown (for next/prev in the viewer)
const F = { q: '', svc: new Set(), platform: '', brand: '', caliber: '', sort: 'featured', shown: 24 };

fetch('data/projects.json')
  .then(r => r.json())
  .then(d => { P = d; $('#statBuilds').textContent = P.length; hero(); filters(); services(); route(); })
  .catch(() => { $('#grid').innerHTML = '<p class="lede">The gallery couldn\'t load. Refresh to try again.</p>'; });

// count how often each value appears, most common first
function options(key) {
  const m = new Map(); P.forEach(p => { if (p[key]) m.set(p[key], (m.get(p[key]) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
function filters() {
  const select = (id, key, label) => {
    $(id).innerHTML = `<option value="">${label}: All</option>` + options(key).map(([v, n]) => `<option value="${esc(v)}">${esc(v)} (${n})</option>`).join('');
    $(id).addEventListener('change', e => { F[key] = e.target.value; F.shown = 24; render(); });
  };
  select('#fPlatform', 'platform', 'Platform'); select('#fBrand', 'brand', 'Brand'); select('#fCaliber', 'caliber', 'Caliber');
  const count = k => P.filter(p => p.services.includes(k)).length;
  $('#fService').innerHTML = `<button class="chip on" data-k="" type="button">All services <em>${P.length}</em></button>` +
    SERVICES.filter(s => count(s.key)).map(s => `<button class="chip" data-k="${esc(s.key)}" type="button">${s.label} <em>${count(s.key)}</em></button>`).join('');
  $('#fService').addEventListener('click', e => {
    const c = e.target.closest('.chip'); if (!c) return;
    const k = c.dataset.k; if (!k) F.svc.clear(); else F.svc.has(k) ? F.svc.delete(k) : F.svc.add(k);
    F.shown = 24; render();
  });
  $('#q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); F.shown = 24; render(); });
  $('#sort').addEventListener('change', e => { F.sort = e.target.value; render(); });
  $('#clear').addEventListener('click', clearFilters); $('#clear2').addEventListener('click', clearFilters);
  $('#more').addEventListener('click', () => { F.shown += 24; render(); });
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
  $('#count').innerHTML = `Showing <b>${Math.min(r.length, F.shown)}</b> of <b>${r.length}</b>${r.length !== P.length ? ` matching · ${P.length} total` : ' projects'}`;
  $('#empty').hidden = !!r.length;
  $('#grid').innerHTML = r.slice(0, F.shown).map(card).join('');
  $('#more').hidden = r.length <= F.shown;
}
const ffNo = p => 'FF-' + String(P.indexOf(p) + 1).padStart(3, '0');
function card(p) {
  return `<button class="card" data-slug="${p.slug}" type="button" aria-label="${esc(p.title)}">
    <div class="ph"><span class="idx">${ffNo(p)}</span><img src="${p.images[0]}" alt="" loading="lazy">${p.images[1] ? `<img class="alt" src="${p.images[1]}" alt="" loading="lazy">` : ''}</div>
    <div class="ct"><h3>${esc(p.title)}</h3><span class="spec">${esc(specLine(p) || 'Custom work')}</span>
    <div class="tags">${p.services.map((s, i) => `<span class="tag ${i ? '' : 'hot'}">${esc(svcLabel(s))}</span>`).join('')}</div></div></button>`;
}

/* ---------------------------------------------------------------- 7 PROJECT VIEWER */
let cur = null, ci = 0, lastFocus = null, pushedByUs = false;
function openP(slug, fromHash) {
  const p = P.find(x => x.slug === slug); if (!p) return;
  if ($('#modal').hidden) lastFocus = document.activeElement;
  cur = p; ci = 0;
  const n = P.indexOf(p) + 1;
  $('#mIdx').textContent = `${ffNo(p)}  ·  ${n} of ${P.length}`;
  $('#mEyebrow').innerHTML = `<b>${esc(svcLabel(p.services[0]).toUpperCase())}</b> ${esc(specLine(p))}`;
  $('#mTitle').textContent = p.title;
  $('#mBlurb').textContent = p.blurb || ''; $('#mBlurb').hidden = !p.blurb;
  const rows = [['Services', p.services.map(svcLabel).join(', ')], ['Platform', p.platform], ['Brand', p.brand], ['Caliber', p.caliber], ['Finish', (p.finish || []).join(', ')]].filter(r => r[1]);
  $('#mSpecs').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${esc(r[1])}</dd>`).join('');
  $('#mThumbs').innerHTML = p.images.map((u, i) => `<button type="button" class="${i ? '' : 'on'}" aria-label="Photo ${i + 1}"><img src="${u}" alt="" loading="lazy"></button>`).join('');
  $$('#mThumbs button').forEach((b, i) => b.addEventListener('click', () => pic(i)));
  const many = p.images.length > 1; $('#mThumbs').hidden = !many; $('#mPrev').hidden = $('#mNext').hidden = !many;
  pic(0);
  $('#modal').hidden = false; document.body.style.overflow = 'hidden'; $('#modal').scrollTop = 0;
  if (!fromHash && location.hash !== '#p-' + p.slug) {
    // first build opened adds one history entry (so Back closes the viewer); stepping between builds replaces it
    if (pushedByUs) history.replaceState(null, '', '#p-' + p.slug);
    else { history.pushState(null, '', '#p-' + p.slug); pushedByUs = true; }
  }
  $('#mClose').focus();
}
function pic(i) {
  ci = (i + cur.images.length) % cur.images.length;
  $('#mImg').src = cur.images[ci]; $('#mImg').alt = `${cur.title}, photo ${ci + 1} of ${cur.images.length}`;
  $$('#mThumbs button').forEach((b, j) => b.classList.toggle('on', j === ci));
}
function closeP() {
  $('#modal').hidden = true; document.body.style.overflow = ''; cur = null;
  if (location.hash.startsWith('#p-')) history.replaceState(null, '', '#work');
  pushedByUs = false;
  lastFocus?.focus?.({ preventScroll: true });
}
function stepP(d) { const list = LAST.includes(cur) ? LAST : P; const k = list.indexOf(cur); openP(list[(k + d + list.length) % list.length].slug); }
$('#mClose').addEventListener('click', closeP);
$('#mPrev').addEventListener('click', () => pic(ci - 1)); $('#mNext').addEventListener('click', () => pic(ci + 1));
$('#mPrevP').addEventListener('click', () => stepP(-1)); $('#mNextP').addEventListener('click', () => stepP(1));
$('#mAsk').addEventListener('click', () => { const p = cur; closeP(); prefillFromProject(p); goTo('contact'); });
$('#mMoreLike').addEventListener('click', () => { const p = cur; closeP(); setFilters({ svc: [p.services[0]], platform: p.platform || '' }); document.getElementById('work').scrollIntoView(); });
document.addEventListener('keydown', e => {
  if ($('#modal').hidden) return;
  if (e.key === 'Escape') closeP(); if (e.key === 'ArrowRight') pic(ci + 1); if (e.key === 'ArrowLeft') pic(ci - 1);
  if (e.key === 'Tab') {   // keep keyboard focus inside the viewer while it's open
    const f = $$('#modal button, #modal a[href]').filter(el => !el.hidden && el.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
let touchX = null;
$('#mImg').addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
$('#mImg').addEventListener('touchend', e => { if (touchX == null) return; const dx = e.changedTouches[0].clientX - touchX; if (Math.abs(dx) > 40) pic(ci + (dx < 0 ? 1 : -1)); touchX = null; });
// links like #p-floral-glock open that build directly
function route() {
  const h = location.hash;
  if (h.startsWith('#p-')) openP(h.slice(3), true);
  else if (!$('#modal').hidden) { $('#modal').hidden = true; document.body.style.overflow = ''; cur = null; pushedByUs = false; lastFocus?.focus?.({ preventScroll: true }); }
}
addEventListener('hashchange', route);

/* ---------------------------------------------------------------- 8 SERVICES */
function services() {
  const count = k => P.filter(p => p.services.includes(k)).length;
  const image = s => s.img || (P.find(p => p.svcHero === s.key) || P.find(p => p.services[0] === s.key) || P[0]).images[0];
  const buttons = (s, n) => `${n ? `<button class="btn hot" data-see="${esc(s.key)}" type="button">See ${n} project${n > 1 ? 's' : ''}</button>` : ''}<a class="btn" href="#contact" data-ask="${esc(s.key)}">Get a quote</a>`;
  $('#svc').innerHTML = `<div class="svc-list">${SERVICES.map((s, i) => `<button class="svc-item ${i ? '' : 'on'}" data-i="${i}" type="button"><span>${s.label}</span><em>${count(s.key) ? count(s.key) + ' in gallery' : 'Ask us'}</em></button><div class="svc-m"></div>`).join('')}</div><div class="svc-panel" id="svcPanel"></div>`;
  const show = i => {
    const s = SERVICES[i], n = count(s.key), caps = `<div class="caps">${s.cap.map(c => `<span>${esc(c)}</span>`).join('')}</div>`;
    $('#svcPanel').innerHTML = `<div class="ph"><img src="${image(s)}" alt="${esc(s.label)} work" loading="lazy"></div><div class="body"><h3 class="h-m">${s.label}</h3><p>${esc(s.text)}</p>${caps}<div style="display:flex;gap:10px;flex-wrap:wrap">${buttons(s, n)}</div></div>`;
    $$('.svc-item').forEach((b, j) => b.classList.toggle('on', j === i));
    $$('.svc-m').forEach((m, j) => { m.innerHTML = j === i ? `<img src="${image(s)}" alt="" loading="lazy"><p>${esc(s.text)}</p>${caps}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">${buttons(s, n)}</div>` : ''; });
  };
  $('#svc').addEventListener('click', e => {
    const item = e.target.closest('.svc-item'); if (item) return show(+item.dataset.i);
    const see = e.target.closest('[data-see]'); if (see) { setFilters({ svc: [see.dataset.see] }); document.getElementById('work').scrollIntoView(); }
    const ask = e.target.closest('[data-ask]'); if (ask) { e.preventDefault(); showForm(); checkServices([ask.dataset.ask]); saveDraft(); goTo('contact'); }
  });
  show(0);
  $('#qSvc').innerHTML = SERVICES.map((s, i) => `<label><input type="checkbox" id="qs${i}" value="${esc(s.key)}">${s.label}</label>`).join('');
  restoreDraft();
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
$('#woDate').textContent = new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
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
  done.innerHTML = `<span class="stamp big sent-stamp" aria-hidden="true">Ready to send</span>
    <div class="eyebrow"><b>READY</b> Your request</div><h3 class="h-m">Send this to the shop.</h3>
    <p>Copy it into an email to <strong>FuesleinFirearms@gmail.com</strong>, or open it straight in your email app. Attach photos if you have them.</p>
    <pre>${esc(msg)}</pre>
    <div class="acts"><a class="btn hot" href="${mail}">Open in email</a><button class="btn" type="button" id="qCopy">Copy request</button><button class="btn" type="button" id="qEdit">Edit</button><button class="btn" type="button" id="qNew">Start over</button></div>`;
  form.hidden = true; done.hidden = false;
  done.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
  $('#qCopy').addEventListener('click', () => copy(msg));
  $('#qEdit').addEventListener('click', () => { done.hidden = true; form.hidden = false; $('#qMsg').focus(); });
  $('#qNew').addEventListener('click', () => {
    form.reset(); store.set('draft', null); done.hidden = true; form.hidden = false; $('#qName').focus(); toast('Form cleared');
  });
});
})();
