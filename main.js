// Меню, выбор персонажа, настройки, запуск игры.
(function(){
  const $ = id=>document.getElementById(id);
  let mode='survivor', selChar=CONFIG.characters[0], opts={};

  function show(id){
    ['menu','chars','settings','result'].forEach(s=>$(s).classList.add('hidden'));
    if(id) $(id).classList.remove('hidden');
    if(!id){ $('hud').style.display='none'; $('c').style.display='none'; }
  }

  // карточки персонажей
  function card(cfg, sel){
    const d = document.createElement('div');
    d.className = 'charcard'+(sel?' sel':'');
    d.innerHTML = '<div class="swatch" style="background:#'+cfg.coat.toString(16).padStart(6,'0')+'"></div>'+
      '<div class="nm">'+cfg.name+'</div>'+
      '<div class="ab"><b>'+cfg.ability+'</b><br>'+cfg.desc+'</div>';
    return d;
  }
  function fillChars(forPlay){
    const sl=$('survList'), kl=$('killerList');
    sl.innerHTML=''; kl.innerHTML='';
    CONFIG.characters.forEach(c=>{
      const el=card(c, forPlay&&mode==='survivor'&&selChar.id===c.id);
      if(forPlay&&mode==='survivor') el.onclick=()=>{ selChar=c; fillChars(true); };
      sl.appendChild(el);
    });
    const ke=card(CONFIG.killer, forPlay&&mode==='killer');
    kl.appendChild(ke);
    let startBtn = $('startCharBtn');
    if(forPlay){
      if(!startBtn){
        startBtn=document.createElement('button');
        startBtn.id='startCharBtn'; startBtn.className='btn small'; startBtn.style.marginTop='16px';
        $('chars').querySelector('.panel').appendChild(startBtn);
      }
      startBtn.style.display='block';
      startBtn.textContent='НАЧАТЬ ИГРУ — '+(mode==='survivor'?selChar.name:CONFIG.killer.name).toUpperCase();
      startBtn.onclick=()=>{ start(); };
    } else if(startBtn) startBtn.style.display='none';
  }

  function start(){
    opts = {
      mode, localChar: selChar,
      survivorBots: parseInt($('setBots').value,10),
      difficulty: $('setDiff').value,
      gensNeeded: parseInt($('setGens').value,10)
    };
    show(null);
    $('hud').style.display='block';
    $('c').style.display='block';
    buildTextures();
    if(window._game){ try{ /* перезапуск страницы */ }catch(e){} }
    location.hash='#play';
    window.location.reload();
    // игра стартует после перезагрузки (см. init-блок ниже)
  }

  // сохраняем настройки и перезапускаем страницу в режиме игры
  window.__startOpts = null;
  $('btnPlay').onclick = ()=>{ mode='survivor'; selChar=CONFIG.characters[0]; fillChars(true); show('chars'); };
  $('btnKiller').onclick = ()=>{ mode='killer'; selChar=CONFIG.killer; fillChars(true); show('chars'); };
  $('btnChars').onclick = ()=>{ fillChars(false); show('chars'); };
  $('btnCharsBack').onclick = ()=>show('menu');
  $('btnSettings').onclick = ()=>show('settings');
  $('btnSetBack').onclick = ()=>show('menu');

  // перезапуск в игровом режиме
  const h = location.hash;
  if(h==='#play'){
    try{
      const saved = JSON.parse(sessionStorage.getItem('plague_opts')||'null');
      if(saved){
        $('hud').style.display='block';
        buildTextures();
        window._game = new Game($('c'), saved);
        window.__game = window._game;
      }
    }catch(e){
      document.body.innerHTML='<pre>'+e.stack+'</pre>';
    }
  }
  const _origStart = start;

  // показ результата
  window.showResult = function(escaped, total, m){
    show('result');
    const win = m==='survivor' ? escaped>0 : escaped===0;
    $('resTitle').textContent = win?'ПОБЕДА':'ПОРАЖЕНИЕ';
    $('resTitle').style.color = win?'#8adf8a':'#d06060';
    $('resText').textContent = 'Сбежало выживших: '+escaped+' из '+total+'.'+
      (m==='killer' ? ' Вы играли за Чумного доктора.' : '');
  };

  // перехват кнопки запуска: сохраняем настройки и перезагружаемся
  $('startCharBtn') && null;
  const realFill = fillChars;
  fillChars = function(forPlay){
    realFill(forPlay);
    const btn=$('startCharBtn');
    if(btn&&forPlay){
      btn.onclick=function(){
        const o={ mode, localChar: selChar,
          survivorBots: parseInt($('setBots').value,10),
          difficulty: $('setDiff').value,
          gensNeeded: parseInt($('setGens').value,10) };
        sessionStorage.setItem('plague_opts', JSON.stringify(o));
        location.hash=''; location.hash='#play'; location.reload();
      };
    }
  };
  fillChars(false);
  if(h==='#play' && !window._game){ show('menu'); }
  $('btnAgain').onclick = ()=>{ sessionStorage.removeItem('plague_opts'); location.hash=''; location.reload(); };
})();
