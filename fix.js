/* fix.js · 08/12/2026
   1) "Resumo do período" passa a somar TODOS os anúncios que veicularam no período:
      ativos (cards) + pausados/desativados (seção de pausados). Assim o investimento de um
      período fechado não muda quando um anúncio é pausado, e bate com o Gerenciador.
   2) A seção de pausados passa a respeitar o período e a categoria escolhidos.
   3) Datas com ano: usa o campo "iso" (AAAA-MM-DD) quando existir; senão deduz o ano
      pela data da última atualização (evita o erro da virada para 2027).
   4) Subtítulo do topo mostra o período real dos dados. */
(function () {
  var FX = { data: null, hist: null, auto: {}, extraMeta: {} };
  var ACTIVE = ADS.map(function (a) { return a.id; });
  var CATS = { apo: 'Aposentadoria PcD', aux: 'Auxílio-Acidente', trab: 'Ação Trabalhista', pen: 'Pensão por Morte' };
  var ST = { PAUSED: 'Pausado', CAMPAIGN_PAUSED: 'Pausado', ADSET_PAUSED: 'Pausado', ARCHIVED: 'Arquivado', DELETED: 'Excluído', DISAPPROVED: 'Reprovado', ACTIVE: 'Ativo sem card' };

  function ref() {
    var u = FX.data && FX.data.ultima_atualizacao, p = u ? String(u).split('/') : null;
    if (p && p.length === 3) return { y: +p[2], m: +p[1] };
    var n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1 };
  }
  ddmmToISO = function (ddmm) {
    var p = String(ddmm).split('/'), d = +p[0], m = +p[1], r = ref();
    var y = m > r.m ? r.y - 1 : r.y;
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  };
  function rowISO(r) { return r.iso || ddmmToISO(r.date); }
  function inPeriod(r) {
    var iso = rowISO(r);
    if (selectedDateFrom && iso < selectedDateFrom) return false;
    if (selectedDateTo && iso > selectedDateTo) return false;
    return true;
  }
  getRows = function (ad) {
    if (!selectedDateFrom && !selectedDateTo) return ad.daily;
    return ad.daily.filter(inPeriod);
  };

  var _initDatePicker = initDatePicker;
  initDatePicker = function (data) {
    FX.data = data;
    var all = [];
    Object.keys(data).forEach(function (k) { if (Array.isArray(data[k])) data[k].forEach(function (r) { all.push(rowISO(r)); }); });
    if (all.length) {
      all.sort();
      ['date-from', 'date-to'].forEach(function (id) { var el = document.getElementById(id); if (el) { el.min = all[0]; el.max = all[all.length - 1]; } });
    }
    var sub = document.querySelector('.topbar-info .ti-sub');
    if (sub && data.periodo && data.ultima_atualizacao) {
      var y = String(data.ultima_atualizacao).split('/')[2] || '';
      sub.textContent = 'Campanhas pagas — ' + data.periodo + (y ? '/' + y : '');
    }
  };

  // ── Anúncios fora dos cards (pausados/desativados), vindos do historico.json ──
  function catFromKey(k) {
    if (!k) return null;
    if (/^apcd/.test(k)) return 'apo';
    if (/^aux/.test(k)) return 'aux';
    if (/^trab/.test(k)) return 'trab';
    if (/^pen/.test(k)) return 'pen';
    return null;
  }
  function catFromName(n) {
    n = (n || '').toUpperCase();
    if (/PCD|APOSENTADORIA|HÉRNIA|HERNIA|AUTISMO|AUDI/.test(n)) return 'apo';
    if (/PENS[ÃA]O/.test(n)) return 'pen';
    if (/MOTORISTA|TRABALHISTA/.test(n)) return 'trab';
    if (/CLT|ACIDENT|SEQUELA|FRIGOR|LIDERHUB|INSS/.test(n)) return 'aux';
    return null;
  }
  // Liga cada anúncio da Meta ao card do painel (para mostrar a frase #NN dos pausados)
  var SIG = null;
  function keyBySig(a) {
    if (!FX.data) return null;
    if (!SIG) {
      SIG = {};
      Object.keys(FX.data).forEach(function (k) {
        var v = FX.data[k]; if (!Array.isArray(v) || !v.length) return;
        var t = 0; v.forEach(function (x) { t += x.spent || 0; });
        SIG[v[0].date + '|' + t.toFixed(2)] = k;
      });
    }
    var dl = a.daily || []; if (!dl.length) return null;
    var t = 0; dl.forEach(function (x) { t += x.spent || 0; });
    return SIG[dl[0].date + '|' + t.toFixed(2)] || null;
  }
  function cardFor(key) {
    if (!key) return null;
    var L = window.ALL_ADS || ADS;
    for (var i = 0; i < L.length; i++) if (L[i].id === key) {
      var c = L[i], n = (typeof NUM_LH !== 'undefined') ? NUM_LH[key] : null;
      if (n && c.reception) { c.num = 'Anúncio ' + n; c.reception = c.reception.replace(/^#[0-9.]+/, n); }
      return c;
    }
    return null;
  }
  (function () {
    var st = document.createElement('style');
    st.textContent = '.fx-tag{display:inline-block;background:#1B3464;color:#fff;font-weight:800;font-size:12px;padding:2px 8px;border-radius:999px;margin-right:6px;vertical-align:middle}'
      + '.fx-frase{font-size:11.5px;color:#475569;background:#f1f5f9;border-radius:8px;padding:6px 9px;margin-top:6px;line-height:1.35}';
    document.head.appendChild(st);
  })();

  function others() {
    if (!FX.hist) return [];
    var ids = (FX.data && FX.data.ids) || null, inv = {}, activeMeta = {};
    if (ids) {
      Object.keys(ids).forEach(function (k) { inv[ids[k]] = k; });
      ACTIVE.forEach(function (k) { if (ids[k]) activeMeta[ids[k]] = 1; });
    }
    return FX.hist.anuncios.filter(function (a) {
      if (FX.extraMeta[a.id]) return false;
      return ids ? !activeMeta[a.id] : a.status !== 'ACTIVE';
    }).map(function (a) {
      var nm = a.campanha || a.nome || '';
      var key = inv[a.id] || keyBySig(a);
      var cat = catFromKey(key) || catFromName(nm);
      var card = cardFor(key);
      var au = FX.auto[a.id] || {};
      var frase = (card && card.reception) || au.frase || '';
      var tag = frase ? (String(frase).match(/^#[0-9.]+/) || [''])[0] : '';
      var mc = nm.match(/^\s*\[?(\d{2}\/\d{2}\/\d{4})\]?/);
      var rows = (a.daily || []).filter(inPeriod);
      var sp = 0, cv = 0, vw = 0, ck = 0, last = '';
      rows.forEach(function (x) { sp += x.spent || 0; cv += x.convs || 0; vw += x.views || 0; ck += x.clicks || 0; if ((x.spent || 0) > 0) last = x.iso || rowISO(x); });
      return { id: a.id, n: nm.replace(/^\s*\[?\d{2}\/\d{2}\/\d{4}\]?\s*/, ''), st: a.status, cat: cat, sp: sp, cv: cv, vw: vw, ck: ck, last: last, tag: tag, frase: frase, num: card ? card.num : '', criada: mc ? mc[1] : ((a.criado || au.criado) ? String(a.criado || au.criado).split('-').reverse().join('/') : '') };
    }).filter(function (o) {
      return o.sp > 0 && (selectedCat === 'todos' || o.cat === selectedCat);
    }).sort(function (a, b) { return b.sp - a.sp; });
  }

  renderKPIs = function () {
    var vis = getVisibleAds(), a = { sp: 0, cv: 0, vw: 0, ck: 0, n: 0 };
    vis.forEach(function (ad) {
      var g = aggregate(getRows(ad)); if (!g) return;
      a.sp += g.spent; a.cv += g.convs; a.vw += g.views; a.ck += g.clicks; if (g.spent > 0) a.n++;
    });
    var O = others(), p = { sp: 0, cv: 0, vw: 0, ck: 0 };
    O.forEach(function (o) { p.sp += o.sp; p.cv += o.cv; p.vw += o.vw; p.ck += o.ck; });
    var sp = a.sp + p.sp, cv = a.cv + p.cv, vw = a.vw + p.vw, ck = a.ck + p.ck;
    var cpc = cv > 0 ? sp / cv : 0, eff = effColor(cpc);
    var set = function (id, t) { var el = document.getElementById(id); if (el) el.textContent = t; };
    set('kpi-spent', fmtR(sp));
    set('kpi-convs', fmtN(cv));
    set('kpi-cpc', fmtR(cpc));
    set('kpi-views', fmtK(vw));
    set('kpi-clicks', fmtN(ck));
    var c = document.getElementById('kpi-cpc'); if (c) c.style.color = eff.text;
    var loading = !FX.hist;
    set('kpi-spent-sub', loading ? 'Carregando pausados…' : fmtR(a.sp).replace('R$ ', '') + ' ativos + ' + fmtR(p.sp).replace('R$ ', '') + ' pausados');
    set('kpi-convs-sub', loading ? 'Carregando pausados…' : fmtN(a.cv) + ' ativos + ' + fmtN(p.cv) + ' pausados');
    set('kpi-cpc-sub', eff.label);
    set('kpi-clicks-sub', 'CTR: ' + (vw > 0 ? (ck / vw * 100).toFixed(2) : '0.00') + '%');
    set('kpi-views-sub', a.n + ' ativos + ' + O.length + ' pausados no período');
  };

  function fmtD(iso) { if (!iso) return '—'; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function renderPausedFx() {
    var old = document.getElementById('paused-sec');
    if (!old) return;
    old.style.display = 'none';
    var el = document.getElementById('paused-fx');
    if (!el) { el = document.createElement('div'); el.id = 'paused-fx'; el.style.marginBottom = '28px'; old.parentNode.insertBefore(el, old.nextSibling); }
    if (!FX.hist) { el.innerHTML = '<div class="pz-note">Carregando anúncios pausados…</div>'; return; }
    var O = others();
    var per = (selectedDateFrom || selectedDateTo) ? ('de ' + fmtD(selectedDateFrom) + ' a ' + fmtD(selectedDateTo)) : 'em todo o histórico';
    if (!O.length) { el.innerHTML = '<div class="pz-note">Nenhum anúncio pausado veiculou ' + per + '.</div>'; return; }
    var tg = 0, tc = 0; O.forEach(function (o) { tg += o.sp; tc += o.cv; });
    var h = '<div class="pz-sum"><div class="pz-chip"><small>Pausados que veicularam</small><b>' + O.length + '</b></div>'
      + '<div class="pz-chip"><small>Investido neles ' + (selectedDateFrom || selectedDateTo ? 'no período' : '') + '</small><b>' + fmtR(tg) + '</b></div>'
      + '<div class="pz-chip"><small>Conversas geradas</small><b>' + fmtN(tc) + '</b></div></div><div class="pz-grid">';
    O.forEach(function (o, i) {
      h += '<div class="pz-card' + (o.st === 'ARCHIVED' ? ' arq' : '') + '"' + (i >= 9 ? ' data-x="1" style="display:none"' : '') + '>'
        + '<div class="pz-top"><div><div class="pz-title">' + (o.tag ? '<span class="fx-tag">' + o.tag + '</span>' : '') + o.n + '</div><div class="pz-sub">' + (o.criada ? 'Criada em ' + o.criada + ' · ' : '') + (o.cat ? CATS[o.cat] : 'Sem categoria') + '</div>' + (o.frase ? '<div class="fx-frase">' + o.frase + '</div>' : '') + '</div><span class="pz-badge">' + (ST[o.st] || 'Desativado') + '</span></div>'
        + '<div class="pz-stop"><div><small>Último dia com gasto ' + (selectedDateFrom || selectedDateTo ? 'no período' : '') + '</small><b>' + fmtD(o.last) + '</b></div></div>'
        + '<div class="pz-m"><div><small>Gasto</small><b>' + fmtR(o.sp) + '</b></div><div><small>Conversas</small><b>' + fmtN(o.cv) + '</b></div><div><small>Custo/conv.</small><b>' + (o.cv ? fmtR(o.sp / o.cv) : '—') + '</b></div></div></div>';
    });
    h += '</div>';
    if (O.length > 9) h += '<button class="pz-more" id="pz-more-fx">Ver mais ' + (O.length - 9) + ' anúncios</button>';
    h += '<div class="pz-note">Valores ' + per + '. Esses anúncios já estão somados no Resumo do período lá em cima. Histórico gerado em ' + FX.hist.gerado_em + '.</div>';
    el.innerHTML = h;
    var b = document.getElementById('pz-more-fx');
    if (b) b.onclick = function () { el.querySelectorAll('[data-x]').forEach(function (c) { c.style.display = ''; }); b.remove(); };
  }

  function relabel() {
    document.querySelectorAll('#intel-bar .intel-item').forEach(function (it) {
      it.innerHTML = it.innerHTML.replace('Total investido:', 'Investido nos ativos:').replace('Total conversas:', 'Conversas dos ativos:');
    });
    document.querySelectorAll('.kpi-card').forEach(function (cd) {
      var l = cd.querySelector('.kpi-lbl'), t = cd.querySelector('.kpi-help .tip');
      if (l && t && /investido/i.test(l.textContent)) t.textContent = 'Tudo o que foi gasto no período: anúncios ativos + anúncios pausados que veicularam no período. Deve bater com o Gerenciador de Anúncios.';
    });
    document.querySelectorAll('.section-title').forEach(function (s) {
      if (/pausados/i.test(s.textContent) && !s.dataset.fx) {
        s.dataset.fx = 1;
        s.childNodes.forEach(function (n) { if (n.nodeType === 3 && /desativados/.test(n.textContent)) n.textContent = n.textContent.replace('desativados', 'desativados que veicularam no período'); });
      }
    });
  }

  // Ativos = anúncios com status ACTIVE na Meta (historico.json), não só a lista fixa do index.html
  function syncActive() {
    var ids = FX.data && FX.data.ids;
    if (!ids || !FX.hist) return;
    var st = {};
    FX.hist.anuncios.forEach(function (a) { st[a.id] = a.status; });
    ACTIVE = ACTIVE.filter(function (k) { return !ids[k] || !st[ids[k]] || st[ids[k]] === 'ACTIVE'; });
    var keep = ADS.filter(function (a) { return ACTIVE.indexOf(a.id) >= 0; });
    ADS.length = 0;
    keep.forEach(function (a) { ADS.push(a); });
  }

  // Anúncios ATIVOS na Meta que não têm card no index.html: o card é montado
  // automaticamente com os dados do historico.json e do ads_auto.json (nome, frase #, capa).
  var CATL = { apo: 'Aposentadoria PcD', aux: 'Auxílio-Acidente', trab: 'Ação Trabalhista', pen: 'Pensão por Morte' };
  function addAutoCards() {
    if (!FX.hist) return;
    var ids = (FX.data && FX.data.ids) || {}, inv = {};
    Object.keys(ids).forEach(function (k) { inv[ids[k]] = k; });
    FX.hist.anuncios.forEach(function (a) {
      if (a.status !== 'ACTIVE') return;
      var key = inv[a.id] || keyBySig(a);
      if (key && ACTIVE.indexOf(key) >= 0) return;            // já tem card ativo
      var card = cardFor(key);
      if (card) {                                             // card antigo reativado na Meta
        if (Array.isArray(FX.data && FX.data[key]) && FX.data[key].length) card.daily = FX.data[key];
        ADS.push(card); ACTIVE.push(key); FX.extraMeta[a.id] = 1; return;
      }
      var au = FX.auto[a.id] || {}, nm = a.campanha || au.campanha || a.nome || '';
      var frase = au.frase || '', tag = (frase.match(/^#[0-9.]+/) || [''])[0];
      var cat = catFromName(nm + ' ' + (au.titulo || '')) || 'aux';
      var id = 'auto_' + a.id;
      ADS.push({
        id: id, cat: cat, catLabel: CATL[cat], num: tag ? 'Anúncio ' + tag : 'Anúncio novo', person: '',
        headline: (au.titulo || nm.replace(/^\s*\[?\d{2}\/\d{2}\/\d{4}\]?\s*/, '')).toUpperCase(),
        reception: frase || nm, igUrl: au.ig || '',
        bgGradient: 'linear-gradient(160deg, #1B3464 0%, #2d5fa3 60%, #1B4B3B 100%)',
        imgFile: au.img || '', auto: true,
        daily: (a.daily || []).map(function (x) {
          return { date: x.date, iso: x.iso, views: x.views || 0, clicks: x.clicks || 0, convs: x.convs || 0,
                   spent: x.spent || 0, costPerConv: x.convs ? +(x.spent / x.convs).toFixed(2) : 0, budget: 0 };
        })
      });
      ACTIVE.push(id); FX.extraMeta[a.id] = 1;
    });
  }

  renderAll = function () {
    renderKPIs();
    renderIntel();
    buildCards();
    updateCompChart();
    renderPausedFx();
    relabel();
  };

  Promise.all([
    fetch('historico.json?' + Date.now()).then(function (r) { return r.json(); }),
    fetch('ads_auto.json?' + Date.now()).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
    FX.data ? null : fetch('data.json?' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return null; })
  ]).then(function (res) {
    FX.hist = res[0];
    FX.auto = res[1] || {};
    if (!FX.data && res[2]) initDatePicker(res[2]);
    syncActive();
    addAutoCards();
    renderAll();
  }).catch(function () {
    var el = document.getElementById('paused-fx');
    if (el) el.innerHTML = '<div class="pz-note">Histórico de pausados indisponível — o Resumo mostra só os ativos.</div>';
  });
  setTimeout(relabel, 1500);
})();
