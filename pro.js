/* Design profissional v2 — ativa/desativa via botão "Design" (salvo no navegador) ou ?tema=classico */
(function(){
  var KEY='dashTema';
  function getTheme(){
    try{
      var q=new URLSearchParams(location.search).get('tema');
      if(q==='classico'||q==='pro'){localStorage.setItem(KEY,q);return q;}
      return localStorage.getItem(KEY)||'pro';
    }catch(e){return 'pro';}
  }
  function setTheme(t){try{localStorage.setItem(KEY,t);}catch(e){} apply(t);}
  var sw;
  function apply(t){
    document.body.classList.toggle('pro',t==='pro');
    if(!sw)return;
    sw.textContent=t==='pro'?'Voltar ao design clássico':'Usar o novo design';
  }
  var EMO=/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}️‍]/gu;
  function stripEmoji(root){
    root.querySelectorAll('.section-title,.vl-guide summary,.topbar a,.topbar button,.pro-nav a').forEach(function(el){
      var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),n;
      while((n=w.nextNode())){
        if(EMO.test(n.nodeValue)){EMO.lastIndex=0;n.nodeValue=n.nodeValue.replace(EMO,'').replace(/^\s+/,'');}
        EMO.lastIndex=0;
      }
    });
  }
  function num(s){return parseFloat(String(s).replace(/\./g,'').replace(',','.'))||0;}
  function $(s,r){return (r||document).querySelector(s);}
  function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
  function findTitle(re){return $$('.section-title').filter(function(e){return re.test(e.textContent);})[0];}

  function build(){
    var wrap=$('.wrapper')||$('.wrap'); if(!wrap)return;
    var isHist=!$('#cards-grid');

    /* subtítulo desatualizado */
    $$('.topbar *').forEach(function(e){
      if(!e.children.length && /Campanhas pagas\s*[—-]\s*\S+\s*\d{4}/.test(e.textContent)) e.textContent='Campanhas pagas · Meta Ads';
    });

    /* logo do escritório no cabeçalho */
    var tbar=$('.topbar')||$('.top');
    if(tbar && !$('.pro-logo',tbar)){
      var first=[].slice.call(tbar.children).filter(function(k){return /ARRAES/i.test(k.textContent)&&!/Dashboard/i.test(k.textContent.slice(0,40).replace(/ARRAES.*ADVOCACIA/i,''));})[0];
      var lg=$$('*',tbar).filter(function(e){return !e.children.length&&/^ARRAES/i.test(e.textContent.trim());})[0];
      var host=lg?lg.parentElement:null;
      if(host&&host!==tbar){host.classList.add('pro-hide');}
      else if(lg){lg.classList.add('pro-hide'); var adv=lg.nextElementSibling; if(adv&&/ADVOCACIA/i.test(adv.textContent))adv.classList.add('pro-hide');}
      var im=document.createElement('img'); im.className='pro-logo'; im.src='logo.png'; im.alt='Arraes & Centeno Advocacia';
      tbar.insertBefore(im,tbar.firstChild);
    }

    /* botão de troca de design */
    sw=document.createElement('button'); sw.className='pro-switch'; sw.type='button';
    sw.onclick=function(){setTheme(document.body.classList.contains('pro')?'classico':'pro');};
    document.body.appendChild(sw);

    /* navegação fixa */
    var nav=document.createElement('div'); nav.className='pro-nav';
    if(isHist){
      nav.innerHTML='<a href="index.html">← Dashboard</a><span class="sp"></span><button type="button" id="pro-print">Exportar PDF</button>';
    }else{
      var tR=findTitle(/RESUMO/i),tA=findTitle(/ATIVOS/i),tP=$('.vl-paused-title');
      if(tR)tR.id='p-resumo'; if(tA)tA.id='p-ativos'; if(tP)tP.id='p-pausados';
      nav.innerHTML='<a href="#p-resumo">Resumo</a><a href="#p-desemp">Desempenho</a><a href="#p-ativos">Anúncios ativos</a><a href="#p-pausados">Pausados</a><a href="historico.html">Histórico completo</a><span class="sp"></span><button type="button" id="pro-present">Modo apresentação</button><button type="button" id="pro-print">Exportar PDF</button>';
    }
    var tb=$('.topbar')||$('.top'); tb.parentNode.insertBefore(nav,tb.nextSibling);
    nav.addEventListener('click',function(e){
      var a=e.target.closest('a[href^="#"]'); if(!a)return;
      e.preventDefault(); var t=$(a.getAttribute('href')); if(t)window.scrollTo({top:t.getBoundingClientRect().top+scrollY-70,behavior:'smooth'});
    });
    var pr=$('#pro-print'); if(pr)pr.onclick=function(){window.print();};
    var pp=$('#pro-present'); if(pp)pp.onclick=function(){var on=document.body.classList.toggle('present');pp.textContent=on?'Sair da apresentação':'Modo apresentação';};

    /* rodapé */
    var upd=(document.body.innerText.match(/Atualizado:\s*[\d\/]+/)||[''])[0];
    var foot=document.createElement('div'); foot.className='pro-foot';
    foot.textContent='Arraes & Centeno Advocacia · Dados: Meta Ads · '+(upd||'');
    wrap.appendChild(foot);

    if(isHist){stripEmoji(document);return;}

    /* bloco de desempenho + alertas (antes de ANÚNCIOS ATIVOS) */
    var tA2=$('#p-ativos');
    var tDes=document.createElement('div'); tDes.className='section-title pro-block'; tDes.id='p-desemp'; tDes.textContent='Desempenho dos anúncios';
    var rank=document.createElement('div'); rank.className='pro-block'; rank.id='pro-rank-box';
    tA2.parentNode.insertBefore(tDes,tA2); tA2.parentNode.insertBefore(rank,tA2);

    /* ferramentas de busca / ordenação */
    var tools=document.createElement('div'); tools.className='pro-tools pro-block';
    tools.innerHTML='<input id="pro-q" type="search" placeholder="Buscar por cidade, número ou campanha…"><select id="pro-sort"><option value="">Ordem padrão (por campanha)</option><option value="cpc">Menor custo por conversa</option><option value="cpd">Maior custo por conversa</option><option value="conv">Mais conversas</option><option value="spent">Maior investimento</option></select><span class="cnt" id="pro-cnt"></span>';
    var grid=$('#cards-grid'); grid.parentNode.insertBefore(tools,grid);
    $('#pro-q').addEventListener('input',refresh); $('#pro-sort').addEventListener('change',refresh);

    function cardData(c){
      var cost=$('.cost-box',c),cm=(cost&&cost.innerText.match(/R\$\s*([\d.]+,\d{2})/));
      var conv=0; $$('.metric-box',c).forEach(function(m){ if(/CONVERS/i.test(m.innerText)){var x=m.innerText.match(/[\d.]+(?:,\d+)?/); if(x)conv=num(x[0]);}});
      var sp=$('.sr-val',c),spv=sp?num((sp.innerText.match(/[\d.]+,\d{2}/)||['0'])[0]):0;
      var nb=$('.ad-num-badge',c);
      return {el:c,cost:cm?num(cm[1]):0,conv:conv,spent:spv,
        num:nb?nb.innerText.split('·')[0].trim():'',
        title:($('.ad-headline-text',c)||{innerText:''}).innerText.replace(/\s*—.*$/,'').replace(/^TRABALHADOR\s+/i,'').trim(),
        text:c.innerText.toLowerCase()};
    }
    function refresh(){
      var cards=$$('.ad-card',grid).map(cardData);
      var q=($('#pro-q').value||'').toLowerCase().trim(), mode=$('#pro-sort').value;
      var kids=$$(':scope > *',grid);
      kids.forEach(function(k){ if(!k.classList.contains('ad-card')) k.style.display=(mode||q)?'none':''; });
      var shown=0;
      cards.forEach(function(d){
        var vis=!q||d.text.indexOf(q)>-1; d.el.style.display=vis?'':'none'; if(vis)shown++;
        d.el.style.order='';
      });
      if(mode){
        var arr=cards.filter(function(d){return d.el.style.display!=='none';});
        arr.sort(function(a,b){
          if(mode==='cpc')return (a.cost||1e9)-(b.cost||1e9);
          if(mode==='cpd')return b.cost-a.cost;
          if(mode==='conv')return b.conv-a.conv;
          return b.spent-a.spent;
        });
        arr.forEach(function(d,i){d.el.style.order=i;});
      }
      $('#pro-cnt').textContent=shown+' anúncio'+(shown===1?'':'s')+' exibido'+(shown===1?'':'s');
      return cards;
    }
    function ranking(){
      var cards=refresh(), box=$('#pro-rank-box');
      var ok=cards.filter(function(d){return d.cost>0&&d.conv>0;});
      function rows(arr,color){
        return arr.map(function(d,i){
          return '<div class="row" data-i="'+d.el.dataset.pi+'"><span class="pos">'+(i+1)+'</span><span class="nm">'+d.num.replace('Anúncio ','Anúncio ')+'<small>'+d.title+'</small></span><span class="vl" style="color:'+color+'">R$ '+d.cost.toFixed(2).replace('.',',')+'</span></div>';
        }).join('')||'<div style="color:#6b7a90;font-size:13px">Sem dados ainda.</div>';
      }
      cards.forEach(function(d,i){d.el.dataset.pi=i;});
      var best=ok.slice().sort(function(a,b){return a.cost-b.cost;}).slice(0,5);
      var worst=ok.slice().sort(function(a,b){return b.cost-a.cost;}).slice(0,5);
      var bad=cards.filter(function(d){return d.cost>20||(d.spent>50&&d.conv===0);});
      box.innerHTML='<div class="pro-rank"><div class="col"><h4><i style="background:#1f7a5c"></i>5 mais baratos por conversa</h4>'+rows(best,'#1f7a5c')+'</div><div class="col"><h4><i style="background:#b8332f"></i>5 mais caros por conversa</h4>'+rows(worst,'#b8332f')+'</div></div>'+
        (bad.length?'<div class="pro-alert"><b>Atenção:</b> '+bad.length+' anúncio'+(bad.length>1?'s':'')+' com custo acima de R$ 20 por conversa ou sem conversas: '+bad.map(function(d){return '<span class="chip" data-i="'+d.el.dataset.pi+'">'+d.num+'</span>';}).join('')+'</div>':'<div class="pro-alert ok">Nenhum anúncio ativo acima de R$ 20 por conversa.</div>');
      box._cards=cards;
    }
    $('#pro-rank-box').addEventListener('click',function(e){
      var r=e.target.closest('[data-i]'); if(!r)return;
      var c=this._cards[+r.getAttribute('data-i')]; if(!c)return;
      c.el.scrollIntoView({behavior:'smooth',block:'center'});
      c.el.style.outline='3px solid #b8923a'; setTimeout(function(){c.el.style.outline='';},1800);
    });
    var tmr; new MutationObserver(function(){clearTimeout(tmr);tmr=setTimeout(ranking,250);}).observe(grid,{childList:true});
    setTimeout(ranking,900); setTimeout(ranking,2500);
    stripEmoji(document); setTimeout(function(){stripEmoji(document);},1500);
  }
  function init(){build(); apply(getTheme());}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
