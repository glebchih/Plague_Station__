// ИИ ботов: выжившие чинят, спасают, убегают; Доктор охотится и вешает.
function dist2D(a,b){ const dx=a.x-b.x, dz=a.z-b.z; return Math.sqrt(dx*dx+dz*dz); }
function distE(a,b){ return dist2D(a.pos,b.pos); }

function avoidDir(e, wantX, wantZ, G){
  // выбираем направление к цели, обходя препятствия простым перебором
  const base = Math.atan2(wantX, wantZ);
  for(let k=0;k<8;k++){
    const off = (k%2===0?1:-1)*Math.ceil(k/2)*0.5;
    const a = base+off;
    const dx = Math.sin(a), dz = Math.cos(a);
    const px = e.pos.x+dx*1.4, pz = e.pos.z+dz*1.4;
    let blocked = false;
    for(const c of G.W.colliders){
      if(px>c.minX-0.3 && px<c.maxX+0.3 && pz>c.minZ-0.3 && pz<c.maxZ+0.3){ blocked=true; break; }
    }
    if(!blocked) return [dx,dz];
  }
  return [wantX,wantZ];
}

function nearestFreeHook(e, G){
  let best=null, bd=1e9;
  for(const h of G.W.hooks){
    if(h.used || h.victim) continue;
    const d = Math.sqrt((h.x-e.pos.x)**2+(h.z-e.pos.z)**2);
    if(d<bd){ bd=d; best=h; }
  }
  return best;
}
function nearestGen(e, G){
  let best=null, bd=1e9;
  for(const g of G.W.generators){
    if(g.done) continue;
    const d = Math.sqrt((g.x-e.pos.x)**2+(g.z-e.pos.z)**2);
    if(d<bd){ bd=d; best=g; }
  }
  return best;
}

function botThink(e, dt, G){
  e.desiredX = 0; e.desiredZ = 0; e.wantSprint = false; e.botAction = null;

  if(e.isKiller){ botKiller(e, dt, G); return; }
  if(e.state==='downed'){ // раненый ползёт к союзникам
    if(Math.random()<0.01){ e.crawlDir = Math.random()*Math.PI*2; }
    if(e.crawlDir!==undefined){
      e.desiredX = Math.sin(e.crawlDir)*0.5; e.desiredZ = Math.cos(e.crawlDir)*0.5;
    }
    return;
  }
  if(e.state!=='ok' && e.state!=='injured') return;

  const killer = G.players.find(p=>p.isKiller && p.state!=='dead');
  const kd = killer ? distE(e, killer) : 999;
  const view = CONFIG.viewDist[G.difficulty] || 20;

  // 1. Спасение с крюка
  let hookedAlly = null;
  for(const p of G.players){
    if(p!==e && !p.isKiller && p.state==='hooked'){ hookedAlly = p; break; }
  }
  if(hookedAlly && kd > 16){
    const h = hookedAlly.hookObj;
    const d = Math.sqrt((h.x-e.pos.x)**2+(h.z-e.pos.z)**2);
    if(d < 2.0){ e.botAction = 'rescue'; e.rescueTarget = hookedAlly; return; }
    const [dx,dz] = avoidDir(e, h.x-e.pos.x, h.z-e.pos.z, G);
    e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true; return;
  }

  // 2. Побег, если поезд готов и Доктор далеко
  if(G.W.train.ready && kd > 25){
    const d = Math.sqrt((G.W.train.x-e.pos.x)**2 + (G.W.train.z-e.pos.z)**2);
    if(d < 4.0){ e.botAction = 'board'; return; }
    const [dx,dz] = avoidDir(e, G.W.train.x-e.pos.x, G.W.train.z-e.pos.z, G);
    e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true; return;
  }

  // 3. Побег от Доктора
  if(kd < view){
    if(kd < 5){
      // ищем ближайшую стоячую паллету
      let pal=null, pd=1e9;
      for(const p of G.W.pallets){
        if(p.state!=='up') continue;
        const d = Math.sqrt((p.x-e.pos.x)**2+(p.z-e.pos.z)**2);
        if(d<pd){ pd=d; pal=p; }
      }
      if(pal && pd<10){
        const [dx,dz] = avoidDir(e, pal.x-e.pos.x, pal.z-e.pos.z, G);
        e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true;
        if(pd < 2.0 && kd < 3.5) e.botAction = 'drop';
        return;
      }
    }
    const [dx,dz] = avoidDir(e, e.pos.x-killer.pos.x, e.pos.z-killer.pos.z, G);
    e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true; return;
  }

  // 4. Лечение себя (Дарвин) / ремонт генератора
  if(e.state==='injured' && e.char.id==='darwin'){ e.botAction='selfheal'; return; }
  const gen = nearestGen(e, G);
  if(gen){
    const d = Math.sqrt((gen.x-e.pos.x)**2+(gen.z-e.pos.z)**2);
    if(d < 2.4){ e.botAction = 'repair'; e.genTarget = gen; return; }
    const [dx,dz] = avoidDir(e, gen.x-e.pos.x, gen.z-e.pos.z, G);
    e.desiredX = dx; e.desiredZ = dz; e.wantSprint = kd<40; return;
  }
  // генераторов нет — к поезду
  const [dx,dz] = avoidDir(e, G.W.train.x-e.pos.x, G.W.train.z-e.pos.z, G);
  e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true;
}

function botKiller(e, dt, G){
  if(e.stunT > 0) return;
  if(e.carrying){
    const h = nearestFreeHook(e, G);
    if(h){
      const d = Math.sqrt((h.x-e.pos.x)**2+(h.z-e.pos.z)**2);
      if(d < 2.2){ e.botAction = 'hook'; e.hookTarget = h; return; }
      const [dx,dz] = avoidDir(e, h.x-e.pos.x, h.z-e.pos.z, G);
      e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true; return;
    }
    e.carrying.state = 'downed'; e.carrying = null;
  }
  // цель: ближайший живой выживший
  let target=null, td=1e9;
  for(const p of G.players){
    if(p.isKiller || p.state==='dead' || p.state==='hooked' || p.state==='escaped' || p.state==='carried') continue;
    const d = distE(e,p);
    if(d<td){ td=d; target=p; }
  }
  const view = CONFIG.viewDist[G.difficulty] || 20;
  if(target && td < view){
    const [dx,dz] = avoidDir(e, target.pos.x-e.pos.x, target.pos.z-e.pos.z, G);
    e.desiredX = dx; e.desiredZ = dz; e.wantSprint = true;
    if(td < CONFIG.killerReach-0.2 && e.attackCd<=0) e.botAction = 'attack';
    return;
  }
  // патруль генераторов
  const gen = nearestGen(e, G);
  if(gen){
    const d = Math.sqrt((gen.x-e.pos.x)**2+(gen.z-e.pos.z)**2);
    if(d > 8){
      const [dx,dz] = avoidDir(e, gen.x-e.pos.x, gen.z-e.pos.z, G);
      e.desiredX = dx; e.desiredZ = dz; e.wantSprint = d>20; return;
    }
  }
  if(Math.random()<0.005) e.patrolYaw = Math.random()*Math.PI*2;
  if(e.patrolYaw===undefined) e.patrolYaw = Math.random()*Math.PI*2;
  e.desiredX = Math.sin(e.patrolYaw)*0.6; e.desiredZ = Math.cos(e.patrolYaw)*0.6;
}
