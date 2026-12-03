/* maumm-board.js — maumm.org 앱 공용 커뮤니티 게시판 (공지 · 글 · 댓글 · 공감)
   앱은 저장 방법만 넘겨줘요:
   MBoard.open({ key, title, color, me:{uid,name,admin}, cats:[['free','자유']], note,
                 listen(cb)→끊기함수, add(data)→Promise, patch(id, data)→Promise, del(id)→Promise, crisis:true })
   글: { uid, name, cat, title, body, at, notice, pinned, comments:[{id,uid,name,body,at}], likes:[uid], editedAt } */
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RISK = /죽고\s*싶|자살|자해|극단적\s*선택|살고\s*싶지\s*않|사라지고\s*싶|목숨|손목을|뛰어내리/;
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const ago = (iso) => { const t = Date.parse(iso); if (!t) return ''; const s = (Date.now() - t) / 1000; if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전'; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const linkify = (t) => esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\n/g, '<br>');
  const CSS = `.mb-bg{position:fixed;inset:0;z-index:2147482900;background:#F6F5F1;display:flex;flex-direction:column;font:15px/1.6 'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;color:#222}
.mb-top{display:flex;align-items:center;gap:8px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:#fff;border-bottom:1px solid #E5E2DA}
.mb-top b{flex:1;font-size:17px}.mb button{font:inherit;cursor:pointer}
.mb-btn{border:0;border-radius:12px;padding:9px 13px;min-height:42px;background:#EEF0EC;color:#222}.mb-btn.p{background:var(--mb);color:#fff;font-weight:700}
.mb-cats{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;background:#fff;border-bottom:1px solid #EEE}
.mb-cats button{flex:none;white-space:nowrap;max-width:none;border:1px solid #DDD;background:#fff;border-radius:99px;padding:6px 13px;white-space:nowrap;min-height:36px}.mb-cats button.on{background:var(--mb);border-color:var(--mb);color:#fff}
.mb-list{flex:1;overflow:auto;padding:10px 12px calc(90px + env(safe-area-inset-bottom))}
.mb-post{background:#fff;border-radius:16px;padding:12px 14px;margin-bottom:10px;box-shadow:0 1px 3px rgba(0,0,0,.05);cursor:pointer}
.mb-post.nt{border:2px solid var(--mb)}.mb-post h4{margin:2px 0 4px;font-size:16px}.mb-post p{margin:0;color:#444;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.mb-meta{font-size:12.5px;color:#888;display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}
.mb-tag{font-size:11.5px;padding:1px 8px;border-radius:99px;background:#EEF0EC;color:#555}.mb-tag.nt{background:var(--mb);color:#fff}.mb-new{width:8px;height:8px;border-radius:50%;background:#E5484D;display:inline-block}
.mb-fab{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));border:0;border-radius:99px;padding:14px 20px;background:var(--mb);color:#fff;font-weight:800;font-size:16px;box-shadow:0 6px 18px rgba(0,0,0,.2)}
.mb-empty{text-align:center;color:#888;padding:40px 10px}
.mb-sheet{position:fixed;inset:0;z-index:2147482950;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center}
.mb-card{background:#fff;border-radius:20px 20px 0 0;width:100%;max-width:640px;max-height:94vh;overflow:auto;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}
.mb-card h3{margin:0 0 6px;font-size:18px}.mb-card label{display:block;font-size:13px;color:#666;margin:10px 0 4px}
.mb-card input,.mb-card textarea,.mb-card select{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1.5px solid #D6D3CB;border-radius:12px;background:#fff}
.mb-card textarea{min-height:140px}.mb-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.mb-row .mb-btn{flex:1}
.mb-body{white-space:normal;word-break:break-word;margin:10px 0;font-size:15.5px}.mb-body a{color:var(--mb)}
.mb-cm{border-top:1px solid #EEE;padding:8px 0}.mb-cm b{font-size:13.5px}.mb-cm .mb-meta{margin-top:0}
.mb-warn{background:#FFF4E5;border-radius:12px;padding:10px;font-size:13.5px;margin:8px 0}
.mb-note{font-size:12.5px;color:#777;background:#F3F2EE;border-radius:10px;padding:8px 10px;margin-bottom:10px}
.mb-like{border:1px solid #DDD;background:#fff;border-radius:99px;padding:5px 12px}.mb-like.on{border-color:#E5484D;color:#E5484D;background:#FFF1F1}
.mb-x{background:none;border:0;color:#999;font-size:13px;padding:2px 6px}`;
  let S = null;
  function ensureCss() { if (!document.getElementById('mb-css')) { const s = document.createElement('style'); s.id = 'mb-css'; s.textContent = CSS; document.head.appendChild(s); } }
  function toast(m) { const t = document.createElement('div'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#222;color:#fff;padding:10px 16px;border-radius:12px;z-index:2147483000;font-size:14px;max-width:90vw'; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
  const seenKey = () => 'mb-seen:' + S.opt.key;
  function unread(posts, key, uid) { const s = LS('mb-seen:' + key) || ''; return (posts || []).filter((p) => p.at > s && p.uid !== uid).length; }
  function open(opt) {
    ensureCss(); close();
    S = { opt, posts: [], cat: 'all', q: '', seen: LS('mb-seen:' + opt.key) || '', unsub: null };
    const bg = document.createElement('div'); bg.className = 'mb-bg mb'; bg.id = 'mb-bg'; bg.style.setProperty('--mb', opt.color || '#2F6B5E');
    document.body.appendChild(bg);
    try { history.pushState({ mb: 1 }, ''); } catch (e) { /* */ }
    S.onPop = () => { if (document.querySelector('.mb-sheet')) { document.querySelector('.mb-sheet').remove(); try { history.pushState({ mb: 1 }, ''); } catch (e) { /* */ } return; } close(true); };
    window.addEventListener('popstate', S.onPop);
    draw();
    S.unsub = opt.listen((list) => { S.posts = (list || []).filter(Boolean); draw(); const d = document.querySelector('.mb-sheet[data-pid]'); if (d) detail(d.dataset.pid, true); }, (e) => { toast('게시판을 불러오지 못했어요' + (e && e.code === 'permission-denied' ? ' (권한 · 서버 규칙을 확인해 주세요)' : '')); });
  }
  function close(fromPop) {
    if (!S) return; try { S.unsub && S.unsub(); } catch (e) { /* */ }
    const latest = S.posts.reduce((m, p) => (p.at > m ? p.at : m), S.seen || ''); if (latest) LS(seenKey(), latest);
    window.removeEventListener('popstate', S.onPop);
    document.querySelectorAll('#mb-bg,.mb-sheet').forEach((e) => e.remove());
    const cb = S.opt.onClose; S = null; if (!fromPop) { try { history.back(); } catch (e) { /* */ } } cb && cb();
  }
  function sorted() {
    const q = S.q.trim().toLowerCase();
    return S.posts.filter((p) => (S.cat === 'all' || (S.cat === 'notice' ? p.notice : p.cat === S.cat)) && (!q || (`${p.title || ''} ${p.body || ''} ${p.name || ''}`).toLowerCase().includes(q)))
      .sort((a, b) => (!!b.pinned - !!a.pinned) || String(b.at).localeCompare(String(a.at)));
  }
  const catName = (k) => ((S.opt.cats || []).find((c) => c[0] === k) || [k, ''])[1];
  function draw() {
    const bg = document.getElementById('mb-bg'); if (!bg || !S) return; const o = S.opt, L = sorted();
    bg.innerHTML = `<div class="mb-top"><button class="mb-btn" id="mb-close" aria-label="닫기">←</button><b>💬 ${esc(o.title || '게시판')}</b><button class="mb-btn" id="mb-find" aria-label="찾기">🔍</button></div>
      <div class="mb-cats"><button data-c="all" class="${S.cat === 'all' ? 'on' : ''}">전체</button><button data-c="notice" class="${S.cat === 'notice' ? 'on' : ''}">📌 공지</button>${(o.cats || []).map(([k, n]) => `<button data-c="${esc(k)}" class="${S.cat === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>
      ${S.finding ? `<div style="padding:8px 12px;background:#fff"><input id="mb-q" placeholder="제목 · 내용 · 이름으로 찾기" value="${esc(S.q)}" style="width:100%;box-sizing:border-box;font:inherit;padding:9px;border:1.5px solid #D6D3CB;border-radius:12px"></div>` : ''}
      <div class="mb-list">${o.note ? `<div class="mb-note">${esc(o.note)}</div>` : ''}${L.length ? L.map((p) => `<div class="mb-post ${p.notice ? 'nt' : ''}" data-pid="${esc(p.id)}">
        <div class="mb-meta" style="margin:0 0 2px">${p.pinned ? '<span>📌</span>' : ''}${p.notice ? '<span class="mb-tag nt">공지</span>' : ''}${p.cat && !p.notice ? `<span class="mb-tag">${esc(catName(p.cat))}</span>` : ''}${p.at > S.seen && p.uid !== (o.me || {}).uid ? '<span class="mb-new" title="새 글"></span>' : ''}</div>
        ${p.title ? `<h4>${esc(p.title)}</h4>` : ''}<p>${esc(p.body || '')}</p>
        <div class="mb-meta"><span>${esc(p.name || '')}</span><span>${ago(p.at)}</span>${(p.likes || []).length ? `<span>❤️ ${(p.likes || []).length}</span>` : ''}${(p.comments || []).length ? `<span>💬 ${(p.comments || []).length}</span>` : ''}</div></div>`).join('') : `<div class="mb-empty">${S.q ? '찾는 글이 없어요.' : '아직 글이 없어요.<br>첫 글을 남겨 보세요 ✍️'}</div>`}</div>
      <button class="mb-fab" id="mb-new">✍️ 글쓰기</button>`;
    bg.querySelector('#mb-close').onclick = () => close();
    bg.querySelector('#mb-find').onclick = () => { S.finding = !S.finding; if (!S.finding) S.q = ''; draw(); const q = bg.querySelector('#mb-q'); if (q) q.focus(); };
    const qi = bg.querySelector('#mb-q'); if (qi) qi.oninput = () => { S.q = qi.value; const pos = qi.selectionStart; draw(); const n = document.querySelector('#mb-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
    bg.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { S.cat = b.dataset.c; draw(); });
    bg.querySelectorAll('[data-pid]').forEach((b) => b.onclick = () => detail(b.dataset.pid));
    bg.querySelector('#mb-new').onclick = () => write();
  }
  function sheet(html, pid) {
    document.querySelectorAll('.mb-sheet').forEach((e) => e.remove());
    const sh = document.createElement('div'); sh.className = 'mb-sheet mb'; if (pid) sh.dataset.pid = pid; sh.style.setProperty('--mb', S.opt.color || '#2F6B5E');
    sh.innerHTML = `<div class="mb-card">${html}</div>`; sh.onclick = (e) => { if (e.target === sh) sh.remove(); }; document.body.appendChild(sh); return sh;
  }
  function riskCheck(text) {
    if (S.opt.crisis === false || !RISK.test(text)) return true;
    return confirm('힘든 마음이 느껴져요. 혼자 견디지 마세요 — 정신건강위기상담 109(24시간)에 바로 전화할 수 있어요.\n\n[확인]을 누르면 글을 올리고, 담당 선생님(관리자)도 볼 수 있어요.');
  }
  function write(edit) {
    const o = S.opt, me = o.me || {}, p = edit || {};
    const sh = sheet(`<h3>${edit ? '글 고치기' : '✍️ 새 글'}</h3>
      ${(o.cats || []).length ? `<label>분류</label><select id="mb-cat">${o.cats.map(([k, n]) => `<option value="${esc(k)}" ${p.cat === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : ''}
      <label>제목 (선택)</label><input id="mb-t" maxlength="80" value="${esc(p.title || '')}">
      <label>내용</label><textarea id="mb-b" maxlength="3000" placeholder="${esc(o.placeholder || '자유롭게 적어 주세요. 다른 사람의 이름 · 연락처 같은 개인정보는 적지 말아 주세요.')}">${esc(p.body || '')}</textarea>
      ${me.admin ? `<label style="display:flex;gap:8px;align-items:center;color:#222"><input type="checkbox" id="mb-nt" ${p.notice ? 'checked' : ''} style="width:auto"> 📌 공지로 올리기 (맨 위에 고정)</label>` : ''}
      <div class="mb-row"><button class="mb-btn" id="mb-c">취소</button><button class="mb-btn p" id="mb-s">${edit ? '고치기' : '올리기'}</button></div>`);
    sh.querySelector('#mb-c').onclick = () => sh.remove();
    sh.querySelector('#mb-s').onclick = async (ev) => {
      const body = sh.querySelector('#mb-b').value.trim(), title = sh.querySelector('#mb-t').value.trim(); if (!body) { toast('내용을 적어 주세요'); return; }
      if (!riskCheck(title + ' ' + body)) return;
      const nt = sh.querySelector('#mb-nt'), cat = sh.querySelector('#mb-cat'); ev.target.disabled = true;
      try {
        if (edit) await o.patch(edit.id, { title, body, cat: cat ? cat.value : (edit.cat || ''), notice: nt ? nt.checked : !!edit.notice, pinned: nt ? nt.checked : !!edit.pinned, editedAt: new Date().toISOString() });
        else await o.add({ uid: me.uid || '', name: me.name || '익명', cat: cat ? cat.value : '', title, body, at: new Date().toISOString(), notice: !!(nt && nt.checked), pinned: !!(nt && nt.checked), comments: [], likes: [] });
        sh.remove(); toast(edit ? '고쳤어요' : '올렸어요');
      } catch (e) { ev.target.disabled = false; toast('올리지 못했어요' + (e && e.code === 'permission-denied' ? ' — 권한이 없어요 (서버 규칙을 확인해 주세요)' : '')); }
    };
  }
  function detail(pid, refresh) {
    const o = S.opt, me = o.me || {}, p = S.posts.find((x) => x.id === pid);
    if (!p) { if (refresh) document.querySelectorAll('.mb-sheet').forEach((e) => e.remove()); return; }
    const mine = p.uid && p.uid === me.uid, liked = (p.likes || []).includes(me.uid);
    const prev = refresh && document.querySelector('#mb-cmt') ? document.querySelector('#mb-cmt').value : '';
    const sh = sheet(`<div class="mb-meta" style="margin:0">${p.notice ? '<span class="mb-tag nt">공지</span>' : ''}${p.cat ? `<span class="mb-tag">${esc(catName(p.cat))}</span>` : ''}<span>${esc(p.name || '')}</span><span>${ago(p.at)}${p.editedAt ? ' · 고침' : ''}</span></div>
      ${p.title ? `<h3 style="margin-top:6px">${esc(p.title)}</h3>` : ''}<div class="mb-body">${linkify(p.body || '')}</div>
      ${RISK.test((p.title || '') + (p.body || '')) && o.crisis !== false ? '<div class="mb-warn">💛 힘든 마음이 담긴 글이에요. 지금 위험하다면 109(정신건강위기상담, 24시간) · 119에 바로 연락하세요.</div>' : ''}
      <div class="mb-row" style="margin-top:4px"><button class="mb-like ${liked ? 'on' : ''}" id="mb-like">❤️ 공감 ${(p.likes || []).length || ''}</button>${mine ? '<button class="mb-x" id="mb-ed">✏️ 고치기</button>' : ''}${mine || me.admin ? '<button class="mb-x" id="mb-del">🗑️ 지우기</button>' : ''}${me.admin && !p.notice ? `<button class="mb-x" id="mb-pin">${p.pinned ? '📌 고정 풀기' : '📌 위에 고정'}</button>` : ''}</div>
      <h4 style="margin:14px 0 4px">댓글 ${(p.comments || []).length}</h4>
      ${(p.comments || []).map((c) => `<div class="mb-cm"><div class="mb-meta"><b>${esc(c.name || '')}</b><span>${ago(c.at)}</span>${c.uid === me.uid || me.admin ? `<button class="mb-x" data-cdel="${esc(c.id)}">지우기</button>` : ''}</div><div>${linkify(c.body)}</div></div>`).join('')}
      <div style="display:flex;gap:6px;margin-top:10px"><input id="mb-cmt" placeholder="댓글 달기" maxlength="1000" value="${esc(prev)}" style="flex:1"><button class="mb-btn p" id="mb-cs">등록</button></div>
      <div class="mb-row"><button class="mb-btn" id="mb-back">목록으로</button></div>`, pid);
    const err = (e) => toast('저장하지 못했어요' + (e && e.code === 'permission-denied' ? ' — 권한이 없어요' : ''));
    sh.querySelector('#mb-back').onclick = () => sh.remove();
    sh.querySelector('#mb-like').onclick = () => { const l = new Set(p.likes || []); if (l.has(me.uid)) l.delete(me.uid); else l.add(me.uid); o.patch(p.id, { likes: [...l] }).catch(err); };
    const ed = sh.querySelector('#mb-ed'); if (ed) ed.onclick = () => write(p);
    const dl = sh.querySelector('#mb-del'); if (dl) dl.onclick = () => { if (!confirm('이 글을 지울까요? 댓글도 함께 지워져요.')) return; o.del(p.id).then(() => { sh.remove(); toast('지웠어요'); }, err); };
    const pn = sh.querySelector('#mb-pin'); if (pn) pn.onclick = () => o.patch(p.id, { pinned: !p.pinned }).catch(err);
    sh.querySelectorAll('[data-cdel]').forEach((b) => b.onclick = () => { if (!confirm('댓글을 지울까요?')) return; o.patch(p.id, { comments: (p.comments || []).filter((c) => c.id !== b.dataset.cdel) }).catch(err); });
    sh.querySelector('#mb-cs').onclick = () => { const i = sh.querySelector('#mb-cmt'), t = i.value.trim(); if (!t) return; if (!riskCheck(t)) return; if ((p.comments || []).length >= 300) { toast('댓글이 너무 많아요'); return; }
      i.value = ''; o.patch(p.id, { comments: [...(p.comments || []), { id: rid(), uid: me.uid || '', name: me.name || '익명', body: t, at: new Date().toISOString() }] }).catch(err); };
  }
  // 이 기기에만 저장하는 게시판 (서버 없을 때)
  function localStoreAdapter(key) {
    const k = 'mb-local:' + key; let subs = [];
    const read = () => { try { return JSON.parse(LS(k) || '[]'); } catch (e) { return []; } };
    const write = (l) => { LS(k, JSON.stringify(l)); subs.forEach((f) => f(l)); };
    return { listen: (cb) => { subs.push(cb); cb(read()); return () => { subs = subs.filter((f) => f !== cb); }; },
      add: async (d) => write([...read(), { id: rid(), ...d }]), patch: async (id, d) => write(read().map((p) => (p.id === id ? { ...p, ...d } : p))), del: async (id) => write(read().filter((p) => p.id !== id)) };
  }
  window.MBoard = { open, close, unread, local: localStoreAdapter };
})();
