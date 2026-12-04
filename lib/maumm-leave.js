/* maumm-leave.js — 휴가 · 휴직 공용 도구 (연차 계산 · 종류별 법정 기준 · 등록 창 · 규정 안내)
   기준: 근로기준법 · 남녀고용평등법(일 · 가정 양립 지원) — 2026. 12. 4. 확인. 기관 취업규칙이 더 유리하면 그 규정을 따라요.
   MLeave.TYPES, MLeave.type(code), MLeave.annual(hire, asOf), MLeave.count(a, b, {weekdays}), MLeave.form(opt), MLeave.guide(color),
   MLeave.on(list, ds) → 그날 해당 휴가, MLeave.label(l, {viewerIsAdmin}) */
(function () {
  'use strict';
  const BASE = '2026. 12. 4.';
  // g: 묶음, s: 근무표 한 글자, paid: 유급 안내, unit: day | half | period, max: 안내용 최대 일수, sens: 남에게는 '휴가'로만 보이기
  const TYPES = [
    { c: 'annual', n: '연차', s: '연', g: '연차 · 휴가', col: '#2F80ED', unit: 'day', paid: '유급', rule: '1년 미만: 1개월 개근마다 1일(최대 11일). 1년 이상 · 출근율 80% 이상: 15일, 3년차부터 2년마다 1일 더(최대 25일). 육아휴직 · 출산전후휴가 기간은 출근한 것으로 봐요. 시간 단위 연차는 2027. 6. 10. 시행 예정(개정 근로기준법).' },
    { c: 'half', n: '반차', s: '반', g: '연차 · 휴가', col: '#56A0F5', unit: 'half', paid: '유급(연차 0.5일)', rule: '연차 0.5일로 계산해요. 오전 · 오후를 골라요.' },
    { c: 'comp', n: '대체휴무 · 보상휴가', s: '대', g: '연차 · 휴가', col: '#6C8EBF', unit: 'day', paid: '유급', rule: '휴일 · 연장근무를 대신해 쉬는 날이에요(근로기준법 제55조 · 제57조, 근로자대표와 서면 합의 필요).' },
    { c: 'event', n: '경조사 휴가', s: '경', g: '연차 · 휴가', col: '#9B59B6', unit: 'day', paid: '기관 규정', rule: '법정 휴가가 아니라 기관 취업규칙에 따라요(예: 본인 결혼 5일, 부모 사망 5일 등).' },
    { c: 'public', n: '공가(예비군 · 검진 · 투표 등)', s: '공', g: '연차 · 휴가', col: '#7F8C8D', unit: 'day', paid: '유급(법령 · 규정)', rule: '예비군 · 민방위 훈련, 공민권 행사, 건강검진 등 법령이나 규정에 따른 공적 사유예요.' },
    { c: 'sick', n: '병가', s: '병', g: '연차 · 휴가', col: '#E67E22', unit: 'day', paid: '기관 규정', sens: true, rule: '법정 휴가가 아니라 기관 취업규칙에 따라요. 다른 직원에게는 "휴가"로만 보여요.' },
    { c: 'edu', n: '교육 · 연수 · 출장', s: '교', g: '근무 외', col: '#16A085', unit: 'day', paid: '근무로 인정', rule: '근무 시간으로 인정되는 교육 · 연수 · 출장이에요.' },
    { c: 'maternity', n: '출산전후휴가', s: '산', g: '임신 · 출산', col: '#E84393', unit: 'period', max: 90, paid: '최초 60일 유급(다태아 75일)', sens: true, rule: '90일(다태아 120일), 출산 후 45일(다태아 60일) 이상이 되게 써요. 유산 위험 등은 출산 전 분할 사용 가능. 임신 중 · 출산 후 1년 미만 여성은 야간(22~06시) · 휴일 근무를 본인 동의 · 인가 없이 시킬 수 없어요(근로기준법 제70조).' },
    { c: 'loss', n: '유산 · 사산휴가', s: '유', g: '임신 · 출산', col: '#C2185B', unit: 'period', paid: '유급(기간별)', sens: true, rule: '임신 기간에 따라 10~90일(11주 이내 10일, 12~15주 10일, 16~21주 30일, 22~27주 60일, 28주 이상 90일). 다른 직원에게는 "휴가"로만 보여요.' },
    { c: 'spouseBirth', n: '배우자 출산전후휴가', s: '배', g: '임신 · 출산', col: '#00A3A3', unit: 'day', max: 20, paid: '20일 유급', rule: '20일 유급. 출산 예정일 50일 전부터 쓸 수 있고, 출산한 날부터 120일이 지나면 못 써요(2026. 9. 18. 시행, 구 배우자 출산휴가).' },
    { c: 'spouseLoss', n: '배우자 유산 · 사산휴가', s: '배', g: '임신 · 출산', col: '#00897B', unit: 'day', max: 5, paid: '최초 3일 유급', sens: true, rule: '최대 5일, 최초 3일 유급. 유산 · 사산한 날부터 20일 안에 청구해요(2026. 9. 18. 신설).' },
    { c: 'ivf', n: '난임치료휴가', s: '난', g: '임신 · 출산', col: '#8E44AD', unit: 'day', max: 6, paid: '최초 4일 유급', sens: true, rule: '연간 6일 이내, 최초 4일 유급(2026. 11. 27. 시행, 종전 2일). 휴가를 이유로 한 불리한 처우는 처벌 대상이에요. 다른 직원에게는 "휴가"로만 보여요.' },
    { c: 'familyCare', n: '가족돌봄휴가', s: '돌', g: '가족 돌봄', col: '#D35400', unit: 'day', max: 10, paid: '무급(기관 규정)', rule: '연간 10일 이내, 일 단위(시간 단위 사용 확대 중). 가족돌봄휴직 기간(연 90일)에 포함돼요.' },
    { c: 'familyLeave', n: '가족돌봄휴직', s: '직', g: '휴직', col: '#A04000', unit: 'period', max: 90, paid: '무급', rule: '연간 최대 90일, 1회 30일 이상. 가족의 질병 · 사고 · 노령으로 돌봄이 필요할 때.' },
    { c: 'parental', n: '육아휴직', s: '육', g: '휴직', col: '#27AE60', unit: 'period', max: 365, paid: '고용보험 육아휴직급여', rule: '만 8세 이하 또는 초등 2학년 이하 자녀. 1년(부모가 각각 3개월 이상 쓰거나 한부모 · 중증장애아동 부모는 1년 6개월). 3번까지 나누어(총 4번) 쓸 수 있어요. 임신 중에도 쓸 수 있고, 배우자에게 유산 · 조산 위험이 있으면 남성도 출생 전에 쓸 수 있어요(2026. 9. 18.). 휴직 기간은 연차 계산 때 출근으로 봐요.' },
    { c: 'parentalShort', n: '단기 육아휴직', s: '육', g: '휴직', col: '#2ECC71', unit: 'period', max: 14, paid: '고용보험 육아휴직급여', rule: '연 1회, 1주 또는 2주 단위(2026. 8. 20. 신설). 전체 육아휴직 기간에서는 빠지지만 분할 횟수에는 들어가지 않아요. 방학 · 휴원 · 자녀 입원 등 돌봄 공백에 써요.' },
    { c: 'childShort', n: '육아기 근로시간 단축', s: '단', g: '단축 근무', col: '#1ABC9C', unit: 'period', paid: '고용보험 단축급여', rule: '만 12세 이하 또는 초등 6학년 이하 자녀. 주 15~35시간, 최대 3년(쓰지 않은 육아휴직 기간의 2배를 더할 수 있음), 1개월 이상 단위. 2026. 9. 18.부터 "대체인력을 못 구했다"는 이유만으로는 거부할 수 없어요. 근무표에서는 그날 근무 시간을 줄여 배정해요.' },
    { c: 'pregShort', n: '임신기 근로시간 단축', s: '단', g: '단축 근무', col: '#48C9B0', unit: 'period', paid: '유급(임금 삭감 없음)', sens: true, rule: '임신 12주 이내 또는 32주 이후(고위험 임신은 전 기간) 하루 2시간 단축. 근무표에서는 야간 · 휴일 근무를 빼 주세요.' },
    { c: 'otherLeave', n: '기타 휴직(질병 · 학업 등)', s: '직', g: '휴직', col: '#7F8C8D', unit: 'period', paid: '기관 규정', sens: true, rule: '기관 인사규정에 따른 휴직이에요. 다른 직원에게는 "휴직"으로만 보여요.' },
  ];
  const T = Object.fromEntries(TYPES.map((t) => [t.c, t]));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const D = (s) => new Date(String(s).slice(0, 10) + 'T00:00');
  function count(a, b, o) { o = o || {}; if (!a) return 0; const s = D(a), e = D(b || a); let n = 0; for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) { if (o.weekdays && (d.getDay() === 0 || d.getDay() === 6)) continue; if (o.holidays && o.holidays.includes(ymd(d))) continue; n++; } return n; }
  // 연차: 입사일 기준 (근로기준법 제60조)
  function annual(hire, asOf) {
    if (!hire) return { total: 0, note: '입사일을 넣으면 연차가 자동 계산돼요.' };
    const h = D(hire), now = asOf ? D(asOf) : new Date(); if (isNaN(h) || now < h) return { total: 0, note: '' };
    let months = (now.getFullYear() - h.getFullYear()) * 12 + (now.getMonth() - h.getMonth()); if (now.getDate() < h.getDate()) months--;
    const years = Math.floor(months / 12);
    if (years < 1) return { total: Math.min(11, Math.max(0, months)), years, months, periodStart: ymd(h), note: `입사 ${months}개월 — 1개월 개근마다 1일(최대 11일)` };
    const total = Math.min(25, 15 + Math.floor((years - 1) / 2));
    const ps = new Date(h); ps.setFullYear(h.getFullYear() + years);
    return { total, years, months, periodStart: ymd(ps), note: `근속 ${years}년 — ${total}일 (출근율 80% 이상 기준)` };
  }
  const on = (list, ds) => (list || []).filter((l) => l.start <= ds && ds <= (l.end || l.start) && l.status !== 'no');
  function label(l, o) { const t = T[l.type] || { n: l.type, s: '휴' }; if (t.sens && !(o && o.full)) return { n: t.g === '휴직' ? '휴직' : '휴가', s: t.g === '휴직' ? '직' : '휴', col: '#95A5A6' }; return { n: t.n + (l.type === 'half' && l.half ? ` (${l.half === 'pm' ? '오후' : '오전'})` : ''), s: t.s, col: t.col }; }
  function usedAnnual(list, from, to) { return (list || []).filter((l) => (l.type === 'annual' || l.type === 'half') && l.status !== 'no' && (l.end || l.start) >= from && l.start <= to).reduce((s, l) => s + (l.type === 'half' ? 0.5 : count(l.start > from ? l.start : from, (l.end || l.start) < to ? (l.end || l.start) : to, { weekdays: !l.allDays })), 0); }
  const CSS = `.mlv-bg{position:fixed;inset:0;z-index:2147482990;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;font:15px/1.6 'Noto Sans KR','Apple SD Gothic Neo',system-ui,sans-serif;color:#222}
.mlv{background:#fff;border-radius:20px 20px 0 0;width:100%;max-width:560px;max-height:94vh;overflow:auto;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}
.mlv h3{margin:0 0 8px;font-size:18px}.mlv label{display:block;font-size:13px;color:#666;margin:10px 0 4px}
.mlv input,.mlv select,.mlv textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1.5px solid #D6D3CB;border-radius:12px;background:#fff;min-width:0}
.mlv .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mlv .rule{background:#F4F6F8;border-radius:12px;padding:10px 12px;font-size:13.5px;margin-top:10px}
.mlv .warn{background:#FFF4E5;border-radius:12px;padding:8px 12px;font-size:13.5px;margin-top:8px;color:#8A4B00}
.mlv .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.mlv .row button{flex:1 1 120px;min-height:46px;border:0;border-radius:14px;font:inherit;font-weight:700;cursor:pointer;background:#EEF0EC;color:#222}
.mlv .row button.p{background:var(--mlv);color:#fff}.mlv .row button.d{background:#FFF1F0;color:#B03A2E}
.mlv details{border-top:1px solid #EEE;padding:8px 0}.mlv summary{cursor:pointer;font-weight:700}.mlv .t{display:inline-block;min-width:22px;text-align:center;border-radius:6px;color:#fff;font-size:12px;padding:0 4px;margin-right:6px}`;
  function css() { if (!document.getElementById('mlv-css')) { const s = document.createElement('style'); s.id = 'mlv-css'; s.textContent = CSS; document.head.appendChild(s); } }
  function sheet(html, color) { css(); close(); const bg = document.createElement('div'); bg.id = 'mlv-bg'; bg.className = 'mlv-bg'; bg.style.setProperty('--mlv', color || '#2F5D50'); bg.innerHTML = `<div class="mlv">${html}</div>`; bg.onclick = (e) => { if (e.target === bg) close(); }; document.body.appendChild(bg); return bg.firstChild; }
  function close() { const b = document.getElementById('mlv-bg'); if (b) b.remove(); }
  // 등록 · 고치기 창
  function form(opt) {
    const v = Object.assign({ type: 'annual', start: opt.date || ymd(new Date()), end: '', half: 'am', memo: '', who: (opt.people && opt.people[0] && opt.people[0].id) || '' }, opt.value || {});
    const groups = [...new Set(TYPES.map((t) => t.g))].filter((g) => !opt.groups || opt.groups.includes(g));
    const sh = sheet(`<h3>${opt.value && opt.value.id ? '✏️ 휴가 · 휴직 고치기' : '🏖️ 휴가 · 휴직 등록'}</h3>
      ${opt.people && opt.people.length > 1 ? `<label>누구</label><select id="lv-who">${opt.people.map((p) => `<option value="${esc(p.id)}" ${p.id === v.who ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}
      <label>종류</label><select id="lv-type">${groups.map((g) => `<optgroup label="${esc(g)}">${TYPES.filter((t) => t.g === g).map((t) => `<option value="${t.c}" ${t.c === v.type ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</optgroup>`).join('')}</select>
      <div class="two"><div><label>시작</label><input type="date" id="lv-s" value="${esc(v.start)}"></div><div id="lv-ew"><label>끝 (하루면 비워 두기)</label><input type="date" id="lv-e" value="${esc(v.end || '')}"></div></div>
      <div id="lv-hw"><label>반차</label><select id="lv-h"><option value="am" ${v.half !== 'pm' ? 'selected' : ''}>오전</option><option value="pm" ${v.half === 'pm' ? 'selected' : ''}>오후</option></select></div>
      <label>메모 (선택 · 사유는 꼭 필요할 때만)</label><input id="lv-m" maxlength="100" value="${esc(v.memo || '')}">
      <div class="rule" id="lv-rule"></div><div id="lv-warn"></div>
      ${opt.note ? `<p style="font-size:12.5px;color:#777;margin:8px 0 0">${esc(opt.note)}</p>` : ''}
      <div class="row">${opt.value && opt.value.id && opt.onDelete ? '<button class="d" id="lv-del">🗑️ 지우기</button>' : ''}<button id="lv-x">취소</button><button class="p" id="lv-ok">${esc(opt.okLabel || '저장')}</button></div>
      <p style="font-size:11.5px;color:#999;margin:10px 0 0">법령 기준 ${BASE} · 기관 취업규칙이 더 유리하면 그 규정을 따라요.</p>`, opt.color);
    const q = (s) => sh.querySelector(s);
    const upd = () => {
      const t = T[q('#lv-type').value], s = q('#lv-s').value, e = q('#lv-e').value || s;
      q('#lv-hw').style.display = t.unit === 'half' ? '' : 'none'; q('#lv-ew').style.display = t.unit === 'half' ? 'none' : '';
      const n = t.unit === 'half' ? 0.5 : count(s, e), wd = t.unit === 'half' ? 0.5 : count(s, e, { weekdays: true });
      q('#lv-rule').innerHTML = `<b>${esc(t.n)}</b> · ${esc(t.paid)}<br>${esc(t.rule)}`;
      const w = [];
      if (e < s) w.push('끝 날짜가 시작보다 빨라요.');
      if (t.max && n > t.max) w.push(`이 휴가는 안내 기준 최대 ${t.max}일이에요 (지금 ${n}일).`);
      if (t.c === 'parentalShort' && ![7, 14].includes(n)) w.push('단기 육아휴직은 1주(7일) 또는 2주(14일) 단위예요.');
      if (t.c === 'familyLeave' && n < 30) w.push('가족돌봄휴직은 1회 30일 이상이에요.');
      if (t.c === 'childShort' && n < 28) w.push('육아기 근로시간 단축은 1개월 이상 단위로 써요.');
      if ((t.c === 'annual') && opt.balance) { const b = opt.balance(q('#lv-who') ? q('#lv-who').value : v.who); if (b && b.left != null && wd > b.left) w.push(`남은 연차(${b.left}일)보다 많아요 — 평일 ${wd}일.`); }
      q('#lv-warn').innerHTML = (w.length ? `<div class="warn">⚠️ ${w.map(esc).join('<br>⚠️ ')}</div>` : '') + `<p style="font-size:13px;color:#555;margin:6px 0 0">${t.unit === 'half' ? '0.5일' : `${n}일${n !== wd ? ` (평일 ${wd}일)` : ''}`}</p>`;
    };
    ['#lv-type', '#lv-s', '#lv-e', '#lv-who'].forEach((s) => { const e = q(s); if (e) e.oninput = e.onchange = upd; }); upd();
    q('#lv-x').onclick = close;
    const del = q('#lv-del'); if (del) del.onclick = async () => { if (!confirm('이 휴가 · 휴직을 지울까요?')) return; await opt.onDelete(opt.value); close(); };
    q('#lv-ok').onclick = async () => {
      const t = T[q('#lv-type').value], s = q('#lv-s').value; let e = q('#lv-e').value || s; if (!s) { alert('시작 날짜를 넣어 주세요'); return; } if (e < s) { alert('끝 날짜가 시작보다 빨라요'); return; }
      if (t.unit === 'half') e = s;
      const out = Object.assign({}, opt.value || {}, { type: t.c, start: s, end: e, half: t.unit === 'half' ? q('#lv-h').value : '', memo: q('#lv-m').value.trim(), who: q('#lv-who') ? q('#lv-who').value : v.who });
      if (!out.id) out.id = 'lv' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      q('#lv-ok').disabled = true; try { await opt.onSave(out); close(); } catch (er) { q('#lv-ok').disabled = false; alert('저장하지 못했어요' + (er && er.message ? ` — ${er.message}` : '')); }
    };
  }
  function guide(color) {
    const groups = [...new Set(TYPES.map((t) => t.g))];
    const sh = sheet(`<h3>📘 휴가 · 휴직 규정 안내</h3><p style="font-size:13px;color:#666;margin:0 0 6px">근로기준법 · 남녀고용평등법 기준 (${BASE} 확인). 법은 최소 기준이라, 기관 취업규칙이 더 유리하면 그 규정을 따라요. 시행령이 바뀌면 고용노동부 안내를 다시 확인해 주세요.</p>
      ${groups.map((g) => `<details ${g === '연차 · 휴가' ? 'open' : ''}><summary>${esc(g)}</summary>${TYPES.filter((t) => t.g === g).map((t) => `<p style="margin:8px 0;font-size:14px"><span class="t" style="background:${t.col}">${esc(t.s)}</span><b>${esc(t.n)}</b> · <span style="color:#555">${esc(t.paid)}</span><br><span style="font-size:13.5px;color:#444">${esc(t.rule)}</span></p>`).join('')}</details>`).join('')}
      <details><summary>근무표 짤 때 꼭 지킬 것</summary><p style="font-size:13.5px">· 임신 중이거나 출산 후 1년이 안 된 여성: 밤 10시~아침 6시 · 휴일 근무는 본인 동의(임신 중은 명시적 청구)와 고용노동부 인가가 있어야 해요(근로기준법 제70조).<br>· 임신 중 시간 외 근무 금지, 출산 후 1년 미만은 하루 2시간 · 주 6시간 · 연 150시간 이내(제71조 · 제74조).<br>· 육아기 근로시간 단축 중에는 단축된 시간 외 연장근무를 시킬 수 없어요(본인 청구 시 주 12시간 이내).<br>· 휴가 · 휴직을 이유로 불리한 처우를 하면 안 돼요.</p></details>
      <div class="row"><button class="p" id="lv-gx">닫기</button></div>`, color);
    sh.querySelector('#lv-gx').onclick = close;
  }
  window.MLeave = { TYPES, type: (c) => T[c], annual, count, on, label, usedAnnual, form, guide, close, BASE, ymd };
})();
