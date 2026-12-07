'use strict';

const narrowScreen = window.matchMedia('(max-width: 760px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const header = document.querySelector('.site-header');
const menuButton = header.querySelector('.menu-toggle');
const menu = header.querySelector('.site-nav');
const page = document.documentElement;

function setMenuOpen(open) {
  const expanded = narrowScreen.matches && open;
  menuButton.setAttribute('aria-expanded', String(expanded));
  menu.inert = narrowScreen.matches && !expanded;
  page.classList.toggle('menu-open', expanded);
}

menuButton.addEventListener('click', () => {
  setMenuOpen(menuButton.getAttribute('aria-expanded') === 'false');
});

for (const link of menu.querySelectorAll('a')) {
  link.addEventListener('click', () => {
    if (!narrowScreen.matches) return;
    setMenuOpen(false);
    document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuButton.focus();
  }
});

document.addEventListener('click', (event) => {
  if (!header.contains(event.target) && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
  }
});

header.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenuOpen(false);
});

narrowScreen.addEventListener('change', () => setMenuOpen(false));
header.querySelector('.header-brand').addEventListener('click', () => setMenuOpen(false));
setMenuOpen(false);
page.classList.add('nav-ready');

function openServiceFromHash() {
  const service = document.getElementById(location.hash.slice(1));
  if (service?.matches('.service-index > details.service-group')) service.open = true;
}

openServiceFromHash();
window.addEventListener('hashchange', openServiceFromHash);

const serviceIndex = document.querySelector('.service-index');

function syncServicePanel(service) {
  const panel = service.querySelector('.service-body');
  if (!service.open && panel.contains(document.activeElement)) {
    service.querySelector('summary').focus({ preventScroll: true });
  }
  panel.inert = !service.open;
  if (service.open) {
    const img = panel.querySelector('img');
    if (img) {
      img.loading = 'eager';
      if (!img.complete) img.decode?.().catch(() => {});
    }
  }
}

const serviceObserver = new MutationObserver((changes) => {
  for (const { target } of changes) syncServicePanel(target);
});

for (const service of serviceIndex.querySelectorAll('details')) {
  syncServicePanel(service);
  serviceObserver.observe(service, { attributes: true, attributeFilter: ['open'] });
}

let serviceScroll;

serviceIndex.addEventListener('click', (event) => {
  const summary = event.target.closest('summary');
  if (!summary) return;
  serviceScroll?.abort();

  const previous = serviceIndex.querySelector('details[open]');
  const next = summary.parentElement;
  if (!previous || !(previous.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING)) return;

  const scroll = new AbortController();
  serviceScroll = scroll;
  const stop = () => scroll.abort();
  const scrollOptions = { passive: true, signal: scroll.signal };
  window.addEventListener('wheel', stop, scrollOptions);
  window.addEventListener('touchmove', stop, scrollOptions);
  const endTime = performance.now() + 340;

  // Keep the selected summary below the sticky header while the row above collapses.
  function keepSummaryVisible(now) {
    if (scroll.signal.aborted || !next.open) {
      stop();
      return;
    }

    const top = summary.getBoundingClientRect().top;
    const safeTop = header.getBoundingClientRect().bottom + 8;
    if (top < safeTop) window.scrollBy({ top: top - safeTop, behavior: 'instant' });

    if (now < endTime && !reducedMotion.matches) requestAnimationFrame(keepSummaryVisible);
    else stop();
  }

  requestAnimationFrame(keepSummaryVisible);
});

function updateHeader() {
  header.classList.toggle('is-compact', window.scrollY > 40);
  if (window.scrollY < 120) {
    for (const link of menu.querySelectorAll('a[aria-current="location"]')) {
      link.removeAttribute('aria-current');
    }
  }
}

window.addEventListener('scroll', updateHeader, { passive: true });
updateHeader();

const hero = document.querySelector('.hero');
const heroBrand = hero.querySelector('.hero-brand');

if (!reducedMotion.matches && scrollY <= 1 && (!location.hash || location.hash === '#top')) {
  hero.classList.add('has-intro');
}

let brandExitScroll;

function updateHeroBrand() {
  const clearance = brandExitScroll - window.scrollY;
  const opacity = reducedMotion.matches ? Number(clearance > 0) : Math.max(0, Math.min(1, clearance / 18));
  const value = String(opacity);
  if (heroBrand.style.opacity !== value) heroBrand.style.opacity = value;
}

function measureHeroBrand() {
  brandExitScroll = window.scrollY + heroBrand.getBoundingClientRect().top - header.offsetHeight;
  updateHeroBrand();
}

measureHeroBrand();
window.addEventListener('scroll', updateHeroBrand, { passive: true });
window.addEventListener('resize', measureHeroBrand, { passive: true });
reducedMotion.addEventListener('change', updateHeroBrand);

if ('ResizeObserver' in window) {
  const heroResize = new ResizeObserver(measureHeroBrand);
  heroResize.observe(hero);
  heroResize.observe(heroBrand);
  heroResize.observe(header);
}

if ('IntersectionObserver' in window) {
  const cta = document.querySelector('.hero-actions');
  const bookingObserver = new IntersectionObserver(([entry]) => {
    page.classList.toggle('show-dock', entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
    page.classList.add('dock-ready');
  }, { rootMargin: '-68px 0px 0px' });
  bookingObserver.observe(cta);
}

const lightbox = document.querySelector('#lightbox');
const galleryLinks = [...document.querySelectorAll('.gallery-link')];

if (typeof lightbox.showModal === 'function' && galleryLinks.length) {
  const photo = document.createElement('img');
  photo.className = 'lightbox-image';
  const errorNote = document.createElement('p');
  errorNote.className = 'lightbox-error';
  errorNote.textContent = 'Не удалось загрузить фотографию.';
  errorNote.hidden = true;
  const media = lightbox.querySelector('.lightbox-media');
  const title = lightbox.querySelector('#lightbox-title');
  const counter = lightbox.querySelector('#lightbox-counter');
  media.append(photo, errorNote);
  let current = 0;
  let trigger;
  let loadToken = 0;

  function showPhoto(index) {
    current = (index + galleryLinks.length) % galleryLinks.length;
    const link = galleryLinks[current];
    const token = ++loadToken;
    title.textContent = link.querySelector('.gallery-label').textContent;
    if (counter) counter.textContent = `${current + 1} / ${galleryLinks.length}`;
    errorNote.hidden = true;
    photo.hidden = false;
    photo.alt = link.querySelector('img').alt;
    photo.classList.add('is-loading');
    media.setAttribute('aria-busy', 'true');

    photo.onload = () => {
      if (token !== loadToken) return;
      photo.classList.remove('is-loading');
      media.removeAttribute('aria-busy');
    };
    photo.onerror = () => {
      if (token !== loadToken) return;
      photo.hidden = true;
      photo.classList.remove('is-loading');
      errorNote.hidden = false;
      media.removeAttribute('aria-busy');
    };
    photo.src = link.href;
    if (photo.complete && photo.naturalWidth > 0) {
      photo.classList.remove('is-loading');
      media.removeAttribute('aria-busy');
    }
  }

  let touchStartX = 0;
  media.addEventListener('touchstart', (event) => {
    touchStartX = event.changedTouches[0]?.clientX ?? 0;
  }, { passive: true });
  media.addEventListener('touchend', (event) => {
    const deltaX = (event.changedTouches[0]?.clientX ?? 0) - touchStartX;
    if (Math.abs(deltaX) > 45) showPhoto(current + (deltaX < 0 ? 1 : -1));
  }, { passive: true });

  galleryLinks.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      showPhoto(index);
      lightbox.showModal();
    });
  });

  lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
  lightbox.querySelector('.lightbox-prev').addEventListener('click', () => showPhoto(current - 1));
  lightbox.querySelector('.lightbox-next').addEventListener('click', () => showPhoto(current + 1));
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener('close', () => trigger?.focus({ preventScroll: true }));
  lightbox.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
}

const mapToggle = document.querySelector('.map-toggle');

if (mapToggle) {
  const viewport = document.getElementById(mapToggle.getAttribute('aria-controls'));
  const preview = viewport.querySelector('.map-link');
  const attribution = document.querySelector('.map-attribution');
  let frame;
  let mapTimer;

  function closeMap() {
    clearTimeout(mapTimer);
    frame?.remove();
    frame = null;
    preview.hidden = false;
    attribution.hidden = false;
    viewport.removeAttribute('aria-busy');
    mapToggle.setAttribute('aria-expanded', 'false');
    mapToggle.textContent = 'Интерактивная карта';
  }

  mapToggle.hidden = false;
  mapToggle.addEventListener('click', () => {
    if (frame) {
      closeMap();
      return;
    }

    const mapUrl = mapToggle.dataset.mapUrl || '';
    if (!/^https:\/\/yandex\.(com|ru)\/map-widget\//.test(mapUrl)) return;

    const widget = document.createElement('iframe');
    widget.title = 'Яндекс Карты · ГРИВА LAB, Калуга, ул. Достоевского, 40';
    widget.allowFullscreen = true;
    widget.loading = 'lazy';
    widget.referrerPolicy = 'no-referrer';
    widget.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    widget.tabIndex = -1;
    widget.addEventListener('load', () => {
      if (frame !== widget) return;
      clearTimeout(mapTimer);
      preview.hidden = true;
      attribution.hidden = true;
      widget.removeAttribute('tabindex');
      viewport.removeAttribute('aria-busy');
      mapToggle.textContent = 'Свернуть карту';
    }, { once: true });
    widget.addEventListener('error', () => {
      if (frame === widget) closeMap();
    }, { once: true });
    widget.src = mapUrl;
    frame = widget;
    viewport.setAttribute('aria-busy', 'true');
    mapToggle.setAttribute('aria-expanded', 'true');
    mapToggle.textContent = 'Отменить загрузку карты';
    viewport.append(widget);

    mapTimer = setTimeout(() => {
      if (frame === widget && viewport.hasAttribute('aria-busy')) {
        closeMap();
      }
    }, 12000);
  });
}

if ('IntersectionObserver' in window) {
  const navLinks = [...menu.querySelectorAll('a[href^="#"]')];
  const sections = navLinks
    .map((link) => ({ link, el: document.getElementById(link.hash.slice(1)) }))
    .filter((item) => item.el);

  if (sections.length) {
    const activeObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const { link, el } of sections) {
          if (el === entry.target) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        }
      }
    }, { rootMargin: '-32% 0px -56% 0px' });

    for (const { el } of sections) activeObserver.observe(el);
  }
}

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.remove('is-waiting');
        revealObserver.unobserve(entry.target);
      } else if (entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? window.innerHeight)) {
        entry.target.classList.add('is-waiting');
      }
    }
  }, { rootMargin: '0px 0px -14px', threshold: .12 });

  for (const item of document.querySelectorAll('.reveal')) {
    revealObserver.observe(item);
  }

  reducedMotion.addEventListener('change', (event) => {
    if (!event.matches) return;
    revealObserver.disconnect();
    document.querySelectorAll('.is-waiting').forEach((item) => item.classList.remove('is-waiting'));
  });
}
