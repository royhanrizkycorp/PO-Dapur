/* PO Dapur versi web: penyimpanan Supabase, login, baca foto, unduh, dan tombol Pasang.
   Menyediakan window.claude.use(...) dengan bentuk yang sama seperti versi Claude,
   sehingga kode aplikasi di index.html tidak perlu diubah. */
(() => {
  'use strict';
  // Baca foto menu sementara dimatikan (gratis, tanpa Claude API). Ubah ke true setelah fungsi /api/baca-foto dipasang.
  const FOTO_AKTIF = false;
  const CFG_KEY = 'po-dapur-config', HOT_KEY = 'po-dapur-hot', LOCAL_KEY = 'po-dapur-v1';
  let sb = null, uid = null, email = '';
  let authedResolve; const authed = new Promise(r => (authedResolve = r));

  /* ---------- konfigurasi ---------- */
  async function loadConfig() {
    try {
      const r = await fetch('/api/config', { cache: 'no-store' });
      if (r.ok) { const c = await r.json(); if (c.url && c.anonKey) { localStorage.setItem(CFG_KEY, JSON.stringify(c)); return c; } }
    } catch (e) { /* offline: pakai yang tersimpan */ }
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); } catch (e) { return null; }
  }

  /* ---------- layar login ---------- */
  function loginScreen(msg) {
    let el = document.getElementById('pd-login');
    if (!el) {
      el = document.createElement('div'); el.id = 'pd-login';
      el.innerHTML = `<form class="pd-card" autocomplete="on">
        <img src="/icons/icon-192.png" alt="" width="64" height="64">
        <h2>PO Dapur</h2><p class="pd-mute">Masuk dengan akun yang dibuat di Supabase.</p>
        <label class="f">Email<input class="in" type="email" name="email" autocomplete="username" required></label>
        <label class="f">Kata sandi<input class="in" type="password" name="password" autocomplete="current-password" required></label>
        <p class="pd-err" role="alert"></p>
        <button class="btn pri" type="submit">Masuk</button></form>`;
      document.body.appendChild(el);
      el.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        const f = e.target, btn = f.querySelector('button'), err = f.querySelector('.pd-err');
        if (!sb) { err.textContent = 'Server belum bisa dihubungi. Periksa internet lalu muat ulang.'; return; }
        btn.disabled = true; err.textContent = '';
        const { data, error } = await sb.auth.signInWithPassword({ email: f.elements.email.value.trim(), password: f.elements.password.value });
        btn.disabled = false;
        if (error || !data.session) { err.textContent = /invalid/i.test(error?.message || '') ? 'Email atau kata sandi salah.' : 'Gagal masuk: ' + (error?.message || 'coba lagi'); return; }
        signedIn(data.session);
      });
    }
    el.querySelector('.pd-err').textContent = msg || '';
    el.classList.remove('hide'); document.body.classList.add('pd-locked');
  }

  function signedIn(session) {
    const prev = localStorage.getItem('po-dapur-uid');
    uid = session.user.id; email = session.user.email || '';
    if (prev && prev !== uid) localStorage.removeItem(LOCAL_KEY); // data akun lain jangan ikut terunggah
    localStorage.setItem('po-dapur-uid', uid);
    document.getElementById('pd-login')?.classList.add('hide'); document.body.classList.remove('pd-locked');
    authedResolve();
  }

  async function init() {
    const cfg = await loadConfig();
    if (!cfg) { loginScreen('Konfigurasi server belum diisi (SUPABASE_URL dan SUPABASE_ANON_KEY di Vercel).'); return; }
    sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
    const { data } = await sb.auth.getSession();
    if (data.session) signedIn(data.session); else loginScreen();
    sb.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT') location.reload(); else if (s) uid = s.user.id; });
  }

  async function logout() {
    if (!confirmLogout()) return;
    localStorage.removeItem(LOCAL_KEY); localStorage.removeItem('po-dapur-uid'); sessionStorage.removeItem(HOT_KEY);
    await sb?.auth.signOut(); location.reload();
  }
  function confirmLogout() { return window.confirm('Keluar dari PO Dapur di perangkat ini?'); }

  /* ---------- database (tabel po_docs) ---------- */
  const listeners = []; let seq = 0, inflight = 0, pulling = false, lastPull = 0;
  const netErr = e => ({ code: (!navigator.onLine || /fetch|network|timeout/i.test(e?.message || '')) ? 'unavailable' : 'error', message: e?.message });

  async function pull() {
    if (!sb || !uid || pulling || !listeners.length) return;
    if (inflight) { setTimeout(pull, 800); return; }
    pulling = true; const s = seq;
    try {
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('po_docs').select('id,data').eq('user_id', uid).range(from, from + 999);
        if (error) throw error;
        rows.push(...data); if (data.length < 1000) break;
      }
      pulling = false;
      if (seq !== s || inflight) { setTimeout(pull, 500); return; } // ada simpanan baru saat mengambil: ambil ulang
      lastPull = Date.now();
      const snap = { docs: rows.map(r => ({ id: r.id, data: () => r.data })), metadata: { fromCache: false } };
      listeners.forEach(cb => cb(snap));
    } catch (e) { pulling = false; setTimeout(pull, 5000); }
  }
  async function write(id, data) {
    seq++; inflight++;
    try {
      const { error } = await sb.from('po_docs').upsert({ user_id: uid, id, data, updated_at: new Date().toISOString() });
      if (error) throw netErr(error);
    } catch (e) { throw e.code ? e : netErr(e); } finally { inflight--; seq++; }
  }
  async function remove(id) {
    seq++; inflight++;
    try { const { error } = await sb.from('po_docs').delete().eq('user_id', uid).eq('id', id); if (error) throw netErr(error); }
    catch (e) { throw e.code ? e : netErr(e); } finally { inflight--; seq++; }
  }
  const collection = {
    doc: id => ({ set: d => write(id, d), delete: () => remove(id) }),
    onSnapshot(cb) { listeners.push(cb); pull(); return () => listeners.splice(listeners.indexOf(cb), 1); }
  };
  // data dari HP/laptop lain ikut muncul saat aplikasi dibuka lagi atau tiap 1 menit
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
  window.addEventListener('online', pull);
  setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - lastPull > 55000) pull(); }, 15000);

  /* ---------- baca foto menu ---------- */
  function shrink(file, max = 1800) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok({ media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
      };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('gambar')); };
      img.src = url;
    });
  }
  const sample = {
    async json(_prompt, opts) {
      const images = await Promise.all((opts?.images || []).slice(0, 10).map(f => shrink(f)));
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/baca-foto', {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (data.session?.access_token || '') },
        body: JSON.stringify({ images })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(j.error || 'gagal'); e.code = r.status === 403 ? 'not_granted' : 'error'; throw e; }
      const t = j.text || '', a = t.indexOf('{'), b = t.lastIndexOf('}');
      return JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t);
    }
  };

  /* ---------- unduh file ---------- */
  const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', json: 'application/json', png: 'image/png' };
  const downloads = {
    async save({ filename, data }) {
      const type = MIME[filename.split('.').pop()] || 'application/octet-stream';
      const blob = data instanceof Blob ? new Blob([data], { type }) : new Blob([data], { type });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }
  };

  /* ---------- jembatan ke aplikasi ---------- */
  let snapFn = null;
  window.addEventListener('pagehide', () => { try { if (snapFn) sessionStorage.setItem(HOT_KEY, JSON.stringify(snapFn())); } catch (e) {} });
  window.claude = {
    async use(name) {
      await authed;
      if (name === 'user') return { id: async () => uid, email: async () => email };
      if (name === 'db') return { collection: () => collection };
      if (name === 'sample') return FOTO_AKTIF ? sample : null;
      if (name === 'downloads') return downloads;
      return null;
    },
    hot: {
      ready(cb) { authed.then(() => { let d = {}; try { d = JSON.parse(sessionStorage.getItem(HOT_KEY) || '{}') || {}; } catch (e) {} cb(d); }); },
      snapshot(fn) { snapFn = fn; }
    }
  };

  /* ---------- tombol Pasang, Keluar, dan label kartu untuk layar HP ---------- */
  let installEvt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; document.getElementById('pd-install')?.classList.remove('hide'); });
  window.addEventListener('appinstalled', () => { installEvt = null; document.getElementById('pd-install')?.classList.add('hide'); });

  function labelTables(root) {
    root.querySelectorAll('table').forEach(t => {
      const hr = t.tHead && t.tHead.rows[t.tHead.rows.length - 1]; if (!hr) return;
      const heads = []; [...hr.cells].forEach(c => { for (let i = 0; i < (c.colSpan || 1); i++) heads.push(c.textContent.trim()); });
      t.classList.toggle('pd-keep', heads.length <= 4 && !t.querySelector('input,select,textarea'));
      [...t.tBodies].forEach(b => [...b.rows].forEach(r => { let i = 0; [...r.cells].forEach(c => { if (!c.hasAttribute('data-l')) c.setAttribute('data-l', c.colSpan > 1 ? '' : (heads[i] || '')); i += c.colSpan || 1; }); }));
      if (t.tFoot) [...t.tFoot.rows].forEach(r => { let i = 0; [...r.cells].forEach(c => { if (!c.hasAttribute('data-l')) c.setAttribute('data-l', c.colSpan > 1 ? '' : (heads[i] || '')); i += c.colSpan || 1; }); });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!FOTO_AKTIF) { const st = document.createElement('style'); st.textContent = '#photoBox{display:none!important}'; document.head.appendChild(st); }
    const top = document.querySelector('header .top');
    if (top) {
      const box = document.createElement('div'); box.className = 'pd-acts';
      box.innerHTML = `<button id="pd-install" class="pd-hbtn hide" type="button">Pasang aplikasi</button><button id="pd-out" class="pd-hbtn ghost" type="button">Keluar</button>`;
      top.appendChild(box);
      box.querySelector('#pd-install').addEventListener('click', async () => {
        if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null;
        box.querySelector('#pd-install').classList.add('hide');
      });
      box.querySelector('#pd-out').addEventListener('click', logout);
      if (installEvt && !standalone()) box.querySelector('#pd-install').classList.remove('hide');
    }
    /* menu bawah di HP: ikon + nama pendek */
    const IC = { menu: 'M4 5h16M4 12h16M4 19h10', po: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', tagihan: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', pesanan: 'M3 7h13v10H3zM16 10h3l2 3v4h-5M7 20a2 2 0 100-4 2 2 0 000 4M17 20a2 2 0 100-4 2 2 0 000 4', rekap: 'M4 20V10M10 20V4M16 20v-7M22 20H2', barang: 'M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10', lain: 'M5 12h.01M12 12h.01M19 12h.01' };
    const SH = { rekap: 'Rekap', barang: 'Barang' };
    document.querySelectorAll('#nav button[data-t]').forEach(b => { const k = b.dataset.t, full = b.textContent.trim();
      b.innerHTML = `<svg class="pd-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k] || IC.lain}"/></svg><span class="pd-full">${full}</span><span class="pd-short">${SH[k] || full}</span>`; });
    const app = document.getElementById('app');
    if (app) { let q = false; new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; labelTables(app); }); }).observe(app, { childList: true, subtree: true }); }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    init();
  });
})();
