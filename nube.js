// DIM Obras · conexión con Supabase
// La app (app.js) fue hecha para guardar sus datos con la interfaz "claude.use(...)".
// Este archivo ofrece esa misma interfaz, pero usando Supabase: inicio de sesión con
// mail y contraseña, una tabla "docs" para los datos y el depósito "fotos" para las imágenes.
(() => {
  const C = window.DIM_CFG;
  const sb = supabase.createClient(C.url, C.key, { auth: { persistSession: true, autoRefreshToken: true } });
  window.sbDIM = sb;
  window.BLOB_PREFIX = C.url + '/storage/v1/object/public/fotos/';

  let listo;
  const sesion = new Promise(r => (listo = r));

  // ---------- pantalla de inicio de sesión ----------
  const css = `
  #login{position:fixed;inset:0;z-index:9999;background:#f4f1ee;display:grid;place-items:center;padding:16px;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1f2a33}
  #login form{background:#fff;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,.12);padding:28px;width:min(380px,100%)}
  #login img{height:54px;display:block;margin:0 auto 14px}
  #login h1{font-size:20px;margin:0 0 4px;text-align:center}
  #login p{margin:0 0 16px;text-align:center;color:#666;font-size:14px}
  #login label{display:block;font-size:14px;margin:10px 0 4px;color:#444}
  #login input{width:100%;box-sizing:border-box;font-size:16px;padding:11px 12px;border:1px solid #ccc;border-radius:10px}
  #login button{width:100%;margin-top:16px;font-size:16px;padding:12px;border:0;border-radius:999px;background:#8a3b2e;color:#fff;cursor:pointer}
  #login button[disabled]{opacity:.6}
  #login .link{background:none;color:#8a3b2e;margin-top:10px;padding:6px;text-decoration:underline}
  #login .err{color:#b00020;font-size:14px;min-height:20px;margin-top:8px;text-align:center}
  #login .ok{color:#11734b}`;

  function pantalla(modo, msg) {
    let el = document.getElementById('login');
    if (!el) {
      const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      el = document.createElement('div'); el.id = 'login'; document.body.appendChild(el);
    }
    const logo = typeof MARCA !== 'undefined' && MARCA.logo ? `<img src="${MARCA.logo}" alt="DIM Arquitectura">` : '';
    if (modo === 'nueva') {
      el.innerHTML = `<form id="fl">${logo}<h1>Nueva contraseña</h1><p>Elegí la contraseña con la que vas a entrar.</p>
        <label for="p1">Contraseña nueva (mínimo 8 caracteres)</label><input id="p1" type="password" autocomplete="new-password" minlength="8" required>
        <button id="bt">Guardar contraseña</button><div class="err" id="er"></div></form>`;
      document.getElementById('fl').onsubmit = async ev => {
        ev.preventDefault(); const b = document.getElementById('bt'); b.disabled = true;
        const { error } = await sb.auth.updateUser({ password: document.getElementById('p1').value });
        b.disabled = false;
        if (error) { document.getElementById('er').textContent = 'No se pudo guardar: ' + error.message; return; }
        history.replaceState(null, '', location.pathname);
        const { data } = await sb.auth.getSession(); if (data.session) entrar(data.session);
      };
      return;
    }
    el.innerHTML = `<form id="fl">${logo}<h1>DIM Obras</h1><p>Entrá con tu usuario del equipo.</p>
      <label for="em">Mail</label><input id="em" type="email" autocomplete="username" required>
      <label for="pw">Contraseña</label><input id="pw" type="password" autocomplete="current-password" required>
      <button id="bt">Entrar</button>
      <button type="button" class="link" id="olv">Olvidé mi contraseña</button>
      <div class="err" id="er">${msg || ''}</div></form>`;
    const er = document.getElementById('er');
    document.getElementById('fl').onsubmit = async ev => {
      ev.preventDefault(); const b = document.getElementById('bt'); b.disabled = true; er.textContent = '';
      const { data, error } = await sb.auth.signInWithPassword({
        email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
      b.disabled = false;
      if (error) { er.textContent = /invalid/i.test(error.message) ? 'Mail o contraseña incorrectos.' : 'No se pudo entrar: ' + error.message; return; }
      entrar(data.session);
    };
    document.getElementById('olv').onclick = async () => {
      const email = document.getElementById('em').value.trim();
      if (!email) { er.textContent = 'Escribí tu mail arriba y volvé a tocar «Olvidé mi contraseña».'; return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      er.className = error ? 'err' : 'err ok';
      er.textContent = error ? 'No se pudo enviar: ' + error.message : 'Te mandamos un mail para elegir una contraseña nueva.';
    };
  }

  function entrar(s) {
    window.DIM_EMAIL = s.user.email;
    const el = document.getElementById('login'); if (el) el.remove();
    listo(s);
  }

  window.cerrarSesion = async () => {
    await sb.auth.signOut();
    try { ['dim5', 'dim5_pend', 'dim_yo', 'dim_nombre'].forEach(k => localStorage.removeItem(k)); } catch (e) {}
    location.reload();
  };

  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') pantalla('nueva'); });

  async function iniciar() {
    const esRecupero = /type=(recovery|invite)/.test(location.hash);
    const { data } = await sb.auth.getSession();
    if (esRecupero) { pantalla('nueva'); return; }
    if (!data.session) { pantalla('login'); return; }
    // comprobar con el servidor que el usuario sigue existiendo (por si se borró o se cambió)
    const { error } = await sb.auth.getUser();
    if (error) { await sb.auth.signOut().catch(() => {}); try { ['dim5', 'dim5_pend', 'dim_yo', 'dim_nombre'].forEach(k => localStorage.removeItem(k)); } catch (e) {} pantalla('login', 'Tu sesión ya no es válida. Entrá de nuevo.'); return; }
    entrar(data.session);
  }
  if (document.body) iniciar(); else addEventListener('DOMContentLoaded', iniciar);

  // ---------- la misma interfaz que usa app.js ----------
  const fallo = e => { const x = new Error((e && e.message) || 'error'); const st = e && (e.status || e.statusCode); x.code = !st || +st >= 500 || +st === 429 ? 'unavailable' : 'error'; return x; };

  function coleccion(path) {
    return {
      doc(name) {
        const d = {
          async get() {
            const { data, error } = await sb.from('docs').select('data').eq('path', path).eq('name', name).maybeSingle();
            if (error) throw fallo(error);
            return { exists: !!data, data: () => data && data.data };
          },
          async set(v) {
            const { error } = await sb.from('docs').upsert({ path, name, data: v, updated_at: new Date().toISOString() });
            if (error) throw fallo(error);
          },
          async delete() {
            const { error } = await sb.from('docs').delete().eq('path', path).eq('name', name);
            if (error) throw fallo(error);
          },
          onSnapshot(cb) {
            const avisar = async () => { try { const s = await d.get(); cb({ ...s, metadata: { hasPendingWrites: false, fromCache: false } }); } catch (e) {} };
            sb.channel('docs-' + name)
              .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'name=eq.' + name }, avisar)
              .subscribe();
            setInterval(avisar, 30000);
            addEventListener('focus', avisar);
          }
        };
        return d;
      }
    };
  }

  const ext = t => ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[t] || '');

  window.claude = {
    async use(k) {
      await sesion;
      if (k === 'db') return { collection: coleccion };
      if (k === 'user') return { id: async () => 'dim' };
      if (k === 'assets') return {
        async upload(b) {
          const id = crypto.randomUUID() + ext(b.type);
          const { error } = await sb.storage.from('fotos').upload(id, b, { contentType: b.type || 'application/octet-stream', upsert: false });
          if (error) throw fallo(error);
          return { id };
        }
      };
      if (k === 'downloads') return {
        async save({ filename, data }) {
          const b = data instanceof Blob ? data : new Blob([data]);
          const u = URL.createObjectURL(b), a = document.createElement('a');
          a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(u), 10000);
        }
      };
      return null;
    }
  };
})();
