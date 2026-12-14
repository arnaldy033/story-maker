(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const manifestURL = new URL('../story/chapters/index.json', location.href);
  const elements = {
    listView: $('chapter-list-view'), readingView: $('reading-view'), list: $('chapter-list'),
    status: $('list-status'), error: $('error-message'), storyTitle: $('story-title'),
    number: $('chapter-number'), title: $('chapter-title'), subtitle: $('chapter-subtitle'),
    content: $('chapter-content'), endNote: $('chapter-end-note'), progress: $('reading-progress'),
    previous: $('previous-chapter'), next: $('next-chapter'), back: $('back-to-list'),
    theme: $('theme-toggle'), smaller: $('font-decrease'), larger: $('font-increase')
  };
  let chapters = [];
  let current = -1;
  let request = 0;
  const storage = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch {} }
  };
  let fontSize = Number(storage.get('reader-font-size')) || 18;
  fontSize = Math.min(26, Math.max(14, fontSize));
  let theme = storage.get('reader-theme');
  if (theme !== 'dark' && theme !== 'light') theme = 'light';

  function applyPreferences() {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--reading-font-size', `${fontSize}px`);
    elements.theme.setAttribute('aria-pressed', String(theme === 'dark'));
    elements.theme.setAttribute('aria-label', theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap');
    elements.smaller.disabled = fontSize <= 14;
    elements.larger.disabled = fontSize >= 26;
  }
  elements.theme.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    storage.set('reader-theme', theme); applyPreferences();
  });
  function changeFont(amount) {
    fontSize = Math.min(26, Math.max(14, fontSize + amount));
    storage.set('reader-font-size', String(fontSize)); applyPreferences(); updateProgress();
  }
  elements.smaller.addEventListener('click', () => changeFont(-2));
  elements.larger.addEventListener('click', () => changeFont(2));
  applyPreferences();

  function error(message) { elements.error.textContent = message; elements.error.hidden = !message; }
  function chapterURL(chapter) { return new URL(chapter.file, manifestURL); }
  function route(id, replace = false) {
    const url = new URL(location.href);
    if (id) url.searchParams.set('chapter', id); else url.searchParams.delete('chapter');
    history[replace ? 'replaceState' : 'pushState']({}, '', url);
    showRoute();
  }
  function updateProgress() {
    if (elements.readingView.hidden) { elements.progress.style.width = '0%'; return; }
    const remaining = document.documentElement.scrollHeight - innerHeight;
    const percent = remaining > 0 ? Math.min(100, Math.max(0, scrollY / remaining * 100)) : 100;
    elements.progress.style.width = `${percent}%`;
  }
  addEventListener('scroll', updateProgress, { passive: true });
  addEventListener('resize', updateProgress);
  addEventListener('popstate', showRoute);
  elements.back.addEventListener('click', () => route(null));
  elements.previous.addEventListener('click', () => { if (current > 0) route(chapters[current - 1].id); });
  elements.next.addEventListener('click', () => { if (current < chapters.length - 1) route(chapters[current + 1].id); });

  function showList() {
    ++request; current = -1;
    elements.readingView.hidden = true; elements.listView.hidden = false;
    error(''); document.title = `${elements.storyTitle.textContent} — Ruang Baca`;
    scrollTo(0, 0); updateProgress();
  }
  function renderBlock(block, url) {
    if (!block || typeof block !== 'object') return;
    if (block.type === 'paragraph' || block.type === 'dialogue') {
      if (typeof block.text !== 'string') return;
      const p = document.createElement('p');
      let text = block.text;
      if (block.type === 'dialogue' && text.trim() && !/^[“"‘']/.test(text.trim())) text = `“${text}”`;
      p.textContent = text;
      elements.content.append(p);
    } else if (block.type === 'scene_break') {
      const hr = document.createElement('hr');
      hr.setAttribute('aria-label', 'Pergantian adegan'); elements.content.append(hr);
    } else if (block.type === 'image' && typeof block.src === 'string') {
      let imageURL;
      try { imageURL = new URL(block.src, url); } catch { return; }
      if (!['http:', 'https:'].includes(imageURL.protocol)) return;
      const figure = document.createElement('figure');
      const image = document.createElement('img');
      image.src = imageURL.href; image.alt = typeof block.alt === 'string' ? block.alt : '';
      image.loading = 'lazy';
      image.addEventListener('error', () => { figure.hidden = true; });
      figure.append(image);
      if (typeof block.caption === 'string' && block.caption) {
        const caption = document.createElement('figcaption'); caption.textContent = block.caption; figure.append(caption);
      }
      elements.content.append(figure);
    }
  }
  async function showRoute() {
    const id = new URL(location.href).searchParams.get('chapter');
    if (!id) { showList(); return; }
    const index = chapters.findIndex(chapter => chapter.id === id);
    if (index < 0) { showList(); error('Bab tidak ditemukan. Silakan pilih bab dari daftar.'); return; }
    const token = ++request;
    current = index; error('');
    elements.listView.hidden = true; elements.readingView.hidden = false;
    elements.number.textContent = chapters[index].number === 0 ? 'Prolog' : `Bab ${chapters[index].number}`;
    elements.title.textContent = chapters[index].title;
    elements.subtitle.hidden = true; elements.endNote.hidden = true;
    elements.content.replaceChildren();
    const loading = document.createElement('p'); loading.textContent = 'Memuat bab…'; loading.setAttribute('role', 'status'); elements.content.append(loading);
    elements.previous.disabled = true; elements.next.disabled = true;
    scrollTo(0, 0); updateProgress();
    try {
      const url = chapterURL(chapters[index]);
      if (url.origin !== manifestURL.origin) throw new Error('Invalid URL');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to load');
      const chapter = await response.json();
      if (!Array.isArray(chapter.content)) throw new Error('Invalid content');
      if (token !== request) return;
      const number = chapter.number ?? chapters[index].number;
      elements.number.textContent = number === 0 ? 'Prolog' : `Bab ${number}`;
      elements.title.textContent = chapter.title || chapters[index].title;
      elements.subtitle.textContent = chapter.subtitle || '';
      elements.subtitle.hidden = !chapter.subtitle;
      elements.endNote.textContent = chapter.end_note || '';
      elements.endNote.hidden = !chapter.end_note;
      elements.content.replaceChildren();
      chapter.content.forEach(block => renderBlock(block, url));
      elements.previous.disabled = index === 0; elements.next.disabled = index === chapters.length - 1;
      document.title = `${elements.title.textContent} — ${elements.storyTitle.textContent}`;
      updateProgress();
    } catch {
      if (token !== request) return;
      elements.content.replaceChildren();
      error('Bab gagal dimuat. Periksa koneksi atau jalankan reader melalui server lokal, lalu coba lagi.');
      elements.previous.disabled = index === 0; elements.next.disabled = index === chapters.length - 1;
    }
  }
  async function init() {
    try {
      const response = await fetch(manifestURL);
      if (!response.ok) throw new Error('Failed to load');
      const manifest = await response.json();
      if (!Array.isArray(manifest.chapters)) throw new Error('Invalid manifest');
      chapters = manifest.chapters.filter(chapter => chapter && typeof chapter.id === 'string' && typeof chapter.file === 'string' && typeof chapter.title === 'string' && ['draft', 'published', 'archived'].includes(chapter.status));
      if (typeof manifest.title === 'string' && manifest.title) elements.storyTitle.textContent = manifest.title;
      elements.list.replaceChildren();
      for (const chapter of chapters) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        const url = new URL(location.href); url.searchParams.set('chapter', chapter.id);
        link.href = url.href;
        const label = chapter.number === 0 ? 'Prolog' : `Bab ${chapter.number}`;
        const status = { draft: 'Draft', published: 'Terbit', archived: 'Arsip' }[chapter.status];
        link.textContent = `${label} — ${chapter.title} · ${status}`;
        link.addEventListener('click', event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault(); route(chapter.id);
        });
        item.append(link); elements.list.append(item);
      }
      elements.status.textContent = chapters.length ? '' : 'Belum ada bab dalam daftar.';
      elements.status.hidden = !!chapters.length;
      showRoute();
    } catch {
      elements.status.textContent = 'Daftar bab tidak tersedia.';
      error('Daftar bab gagal dimuat. Periksa koneksi atau jalankan reader melalui server lokal, lalu muat ulang halaman.');
    }
  }
  init();
})();
