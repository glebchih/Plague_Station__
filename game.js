// Основной игровой цикл, управление, взаимодействия, победа/поражение.
function lerpAngle(a,b,t){
  let d = b-a; while(d>Math.PI) d-=2*Math.PI; while(d<-Math.PI) d+=2*Math.PI;
  return a+d*t;
}
function collideCircle(pos, r, W){
  for(const c of W.colliders){
    const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x-cx, dz = pos.z-cz, d2 = dx*dx+dz*dz;
    if(d2 < r*r){
      const d = Math.sqrt(d2)||0.001;
      pos.x += dx/d*(r-d); pos.z += dz/d*(r-d);
    }
  }
  pos.x = Math.max(-56, Math.min(56, pos.x));
  pos.z = Math.max(-56, Math.min(56, pos.z));
}

class Game {
  constructor(canvas, opts){
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({canvas, antialias:true});
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.1, 300);

    this.scene = new THREE.Scene();
    this.W = buildWorld(this.scene);
    this.difficulty = opts.difficulty || 'normal';
    this.chars = opts.chars || CONFIG.characters;
    this.mode = opts.mode; // 'survivor' | 'killer'
    this.localChar = opts.localChar;
    this.gensNeeded = opts.gensNeeded || 5;
    this.over = false;
    this.clock = new THREE.Clock();
    this.keys = {};
    this.players = [];
    this.doneGens = 0;

    this._makePlayers(opts);
    this._bindInput();
    this._last = performance.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _makePlayers(opts){
    const mk = (cfg, isKiller, isBot, x, z, name)=>{
      const model = isKiller
        ? createHumanoid({scale:1.18, coat:cfg.coat, skin:cfg.skin, accent:cfg.accent, hat:'plague'})
        : createHumanoid({scale:1.0, coat:cfg.coat, skin:cfg.skin, accent:cfg.accent,
                          hair:cfg.hair, moustache:cfg.id==='einstein', beard:cfg.id==='darwin'});
      model.group.position.set(x,0,z);
      this.scene.add(model.group);
      const p = {
        char:cfg, isKiller, isBot, name:name||cfg.name, model,
        pos:new THREE.Vector3(x,0,z), yaw:0, pitch:0,
        state:'ok', hooksUsed:0, hookT:0, hookObj:null,
        attackCd:0, stunT:0, carrying:null, boostT:0,
        actionT:0, regenT:0, desiredX:0, desiredZ:0, wantSprint:false,
        botAction:null, crawlDir:0, dead:false
      };
      this.players.push(p);
      return p;
    };

    if(this.mode==='survivor'){
      const s0 = mk(this.localChar, false, false, this.W.spawnsSurvivor[0][0], this.W.spawnsSurvivor[0][1]);
      s0.isLocal = true; this.local = s0;
      const others = this.chars.filter(c=>c.id!==this.localChar.id);
      const nBots = Math.min(3, this.chars.length-1);
      for(let i=0;i<nBots;i++){
        const c = others[i];
        const s = mk(c, false, true, this.W.spawnsSurvivor[i+1][0], this.W.spawnsSurvivor[i+1][1], c.name);
      }
      mk(CONFIG.killer, true, true, this.W.spawnKiller[0], this.W.spawnKiller[1], 'Чумной доктор');
    } else {
      const k = mk(CONFIG.killer, true, false, this.W.spawnKiller[0], this.W.spawnKiller[1]);
      k.isLocal = true; this.local = k;
      const n = Math.max(0, Math.min(3, opts.survivorBots!==undefined?opts.survivorBots:3));
      const list = this.chars.concat(CONFIG.characters).filter((c,i,arr)=>arr.findIndex(x=>x.id===c.id)===i);
      for(let i=0;i<n;i++){
        const c = list[i%list.length];
        mk(c, false, true, this.W.spawnsSurvivor[i][0], this.W.spawnsSurvivor[i][1], c.name);
      }
    }
  }

  _bindInput(){
    addEventListener('keydown', e=>{ this.keys[e.code]=true; this._keyPress(e.code); });
    addEventListener('keyup', e=>{ this.keys[e.code]=false; });
    this.canvas.addEventListener('click', ()=>{
      if(this.over) return;
      if(!document.pointerLockElement){ this.canvas.requestPointerLock(); }
      Snd.start();
    });
    addEventListener('mousemove', e=>{
      if(document.pointerLockElement===this.canvas && !this.over){
        this.local.yaw -= e.movementX*0.0022;
        this.local.pitch = Math.max(-0.3, Math.min(1.15, this.local.pitch + e.movementY*0.0018));
      }
    });
    addEventListener('resize', ()=>{
      this.camera.aspect = innerWidth/innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
    document.getElementById('hudCtrl').innerHTML =
      'WASD — движение · Shift — бег · Мышь — камера<br>' +
      (this.mode==='survivor'
        ? 'R — чинить/спасать/лечить · Пробел — паллета<br>T — сесть в поезд'
        : 'F — удар · R — поднять/повесить · G — сломать паллету');
    document.getElementById('hint').classList.add('hidden');
  }

  _keyPress(code){
    if(this.over) return;
    const me = this.local;
    if(me.state==='dead'||me.state==='escaped'||me.state==='hooked') return;
    if(code==='Space' && !me.isKiller && me.state!=='downed') this._tryPallet(me);
    if(code==='KeyF' && me.isKiller) this._attack(me);
    if(code==='KeyG' && me.isKiller) this._breakPallet(me);
  }

  _tryPallet(p){
    for(const pal of this.W.pallets){
      const d = Math.sqrt((pal.x-p.pos.x)**2+(pal.z-p.pos.z)**2);
      if(d<2.3){
        if(pal.state==='up'){
          pal.state='down';
          pal.group.rotation.x = Math.PI/2; pal.group.position.y = 0.1;
          Snd.noise(0.3,0.4,400);
          // оглушение Доктора
          const k = this.players.find(q=>q.isKiller);
          if(k && distE(k,p)<3.2 && k.stunT<=0){
            k.stunT = CONFIG.stunTime; Snd.stun();
            if(p.char.id==='tesla'){ p.boostT = 4; }
          }
        } else if(pal.state==='down'){
          // перепрыгивание
          const ang = pal.group.rotation.y;
          const dirx = Math.sin(ang), dirz = Math.cos(ang);
          const side = ((p.pos.x-pal.x)*dirz - (p.pos.z-pal.z)*dirx) > 0 ? 1 : -1;
          p.pos.x = pal.x + dirx*side*1.9;
          p.pos.z = pal.z + dirz*side*1.9;
          collideCircle(p.pos, 0.4, this.W);
          Snd.noise(0.2,0.3,700);
        }
        return;
      }
    }
  }

  _breakPallet(k){
    for(const pal of this.W.pallets){
      const d = Math.sqrt((pal.x-k.pos.x)**2+(pal.z-k.pos.z)**2);
      if(d<2.6 && pal.state==='down'){
        pal.state='broken'; pal.group.visible=false; Snd.noise(0.4,0.5,300);
        return;
      }
    }
  }

  _attack(k){
    if(k.attackCd>0 || k.stunT>0 || k.carrying) return;
    k.attackCd = CONFIG.hitCooldown;
    k.model.attackT = 0.01;
    const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
    Snd.noise(0.15,0.3,500);
    for(const p of this.players){
      if(p.isKiller || p.state==='dead'||p.state==='hooked'||p.state==='escaped'||p.state==='carried') continue;
      const dx=p.pos.x-k.pos.x, dz=p.pos.z-k.pos.z, d=Math.sqrt(dx*dx+dz*dz);
      if(d<CONFIG.killerReach && (dx*fx+dz*fz)/(d||1) > 0.2){
        if(p.state==='ok'){ p.state='injured'; p.regenT=0; }
        else if(p.state==='injured'){ p.state='downed'; }
        Snd.hit();
        if(!p.isBot){ Snd.blip(60,0.4,'sawtooth',0.4); }
        break;
      }
    }
  }

  _hook(victim, hook){
    victim.state='hooked'; victim.hookObj=hook; victim.hookT=CONFIG.hookDeathTime;
    victim.pos.set(hook.x,0,hook.z);
    victim.model.group.position.set(hook.x,1.15,hook.z);
    victim.model.armL.rotation.x=-2.7; victim.model.armR.rotation.x=-2.7;
    victim.model.legL.rotation.x=0.3; victim.model.legR.rotation.x=-0.2;
    hook.used=true; Snd.hookSnd();
    if(victim.hooksUsed>=2){ this._kill(victim); }
  }

  _kill(p){
    p.state='dead'; p.model.group.visible=false;
    if(p.hookObj) p.hookObj.victim=null;
    p.hookObj=null;
  }

  _pickUp(k, v){
    v.state='carried'; k.carrying=v; v.carrier=k;
  }

  _finishAction(p, kind, dt){
    // длительные действия с прогрессом
    if(kind==='repair'){
      const gen = p.genTarget || this._nearGen(p);
      if(!gen) return null;
      const gd = Math.sqrt((gen.x-p.pos.x)**2+(gen.z-p.pos.z)**2);
      if(gd > 3.0){ p.genTarget=null; return null; }
      let rate = CONFIG.repairRate*(p.isBot?0.85:1);
      if(p.char.id==='einstein') rate*=1.35;
      gen.progress += rate*dt;
      if(Math.random()<dt*6) Snd.repairTick();
      if(gen.progress>=100 && !gen.done){
        gen.done=true; gen.bulb.material.color.set(0x4adf6a);
        gen.light.color.set(0x4adf6a); gen.light.intensity=1.2;
        this.doneGens++; Snd.genDone();
        if(this.doneGens>=this.gensNeeded && !this.W.train.ready){
          this.W.train.ready=true; Snd.whistle();
          this.W.train.lampLight.intensity=1.6;
          this.W.train.headlamp.material.color.set(0xf0d080);
        }
      }
      return ['Ремонт генератора', gen.progress];
    }
    if(kind==='rescue'){
      p.actionT += dt;
      if(p.actionT>=3){
        p.actionT=0;
        const v = p.rescueTarget;
        if(v && v.state==='hooked'){
          v.state='injured'; v.hookObj.used=false; v.hookObj.victim=null;
          v.hookObj=null; v.pos.set(v.pos.x,0,v.pos.z);
          v.model.group.position.set(v.pos.x,0,v.pos.z);
          v.model.armL.rotation.x=0; v.model.armR.rotation.x=0;
          v.hooksUsed++;
          if(!v.isBot) this._flash('Вы спасены!');
        }
        p.rescueTarget=null;
      }
      return ['Спасение', p.actionT/3*100];
    }
    if(kind==='heal'){
      p.actionT += dt;
      let t = CONFIG.healTime;
      if(p.char.id==='darwin') t/=1.5;
      if(p.actionT>=t){
        p.actionT=0;
        const v = p.healTarget;
        if(v && v.state==='injured'){ v.state='ok'; if(!v.isBot) this._flash('Вы вылечены!'); }
        p.healTarget=null;
      }
      return ['Лечение', p.actionT/t*100];
    }
    if(kind==='selfheal'){
      p.actionT += dt;
      if(p.actionT>=CONFIG.healTime*1.4){ p.actionT=0; p.state='ok'; }
      return ['Перевязка', p.actionT/(CONFIG.healTime*1.4)*100];
    }
    if(kind==='board'){
      p.actionT += dt;
      if(p.actionT>=1.5){
        p.actionT=0; p.state='escaped'; p.model.group.visible=false;
        if(!p.isBot) this._flash('Вы сбежали на поезде!');
      }
      return ['Посадка в поезд', p.actionT/1.5*100];
    }
    return null;
  }

  _nearGen(p){
    let best=null, bd=1e9;
    for(const g of this.W.generators){
      if(g.done) continue;
      const d=Math.sqrt((g.x-p.pos.x)**2+(g.z-p.pos.z)**2);
      if(d<bd){ bd=d; best=g; }
    }
    if(bd<2.6) return best;
    return null;
  }

  _contextAction(p){
    // что игрок может сделать прямо сейчас (для подсказки)
    if(p.isKiller){
      if(p.carrying){
        for(const h of this.W.hooks){
          if(!h.used){
            const d=Math.sqrt((h.x-p.pos.x)**2+(h.z-p.pos.z)**2);
            if(d<2.6) return {kind:'hook', target:h, text:'R — повесить на крюк'};
          }
        }
        return {kind:null, text:'Несёте выжившего. Найдите свободный крюк.'};
      }
      for(const q of this.players){
        if(q.isKiller||q.state!=='downed') continue;
        if(distE(p,q)<2.2) return {kind:'pickup', target:q, text:'R — поднять выжившего'};
      }
      return {kind:null, text:''};
    }
    if(p.state==='downed') return {kind:null, text:'Вы сбиты. Ползите — вас спасут.'};
    if(p.state==='injured' && p.char.id==='darwin')
      return {kind:'selfheal', text:'R — перевязать раны'};
    for(const q of this.players){
      if(q.isKiller || q===p) continue;
      if(q.state==='hooked'){
        const d=Math.sqrt((q.hookObj.x-p.pos.x)**2+(q.hookObj.z-p.pos.z)**2);
        if(d<2.4) return {kind:'rescue', target:q, text:'R — спасти с крюка'};
      }
      if(q.state==='injured'){
        if(distE(p,q)<1.9) return {kind:'heal', target:q, text:'R — лечить'};
      }
    }
    const g=this._nearGen(p);
    if(g) return {kind:'repair', target:g, text:'R — чинить генератор'};
    if(this.W.train.ready){
      const d=Math.sqrt((this.W.train.x-p.pos.x)**2+(this.W.train.z-p.pos.z)**2);
      if(d<4.5) return {kind:'board', text:'T — сесть в поезд'};
    }
    return {kind:null, text:''};
  }

  _flash(msg){
    const el=document.getElementById('hudStatus');
    el.textContent=msg; el.style.color='#c8b46a';
    clearTimeout(this._flashT);
    this._flashT=setTimeout(()=>{ el.textContent=''; el.style.color=''; }, 2600);
  }

  _applyMovement(p, dt){
    if(p.state==='dead'||p.state==='escaped'||p.state==='hooked') return;
    if(p.state==='carried'){
      const k=p.carrier;
      if(k){
        p.pos.set(k.pos.x - Math.sin(k.yaw)*0.8, 0, k.pos.z - Math.cos(k.yaw)*0.8);
        p.model.group.position.set(p.pos.x, 0.9, p.pos.z);
        p.model.group.rotation.y = k.yaw;
        p.model.legL.rotation.x=0.5; p.model.legR.rotation.x=-0.5;
      }
      return;
    }
    if(p.stunT>0){ p.stunT-=dt; if(p.stunT<=0 && p.model) p.model.group.rotation.z=0; }
    if(p.attackCd>0) p.attackCd-=dt;
    if(p.boostT>0) p.boostT-=dt;

    let sp;
    if(p.isKiller){
      sp = CONFIG.killerSpeed;
      if(p.stunT>0){ sp=0; p.model.group.rotation.z = Math.sin(p.stunT*20)*0.15; }
    } else {
      if(p.state==='downed') sp = 1.0;
      else {
        const sprint = p.wantSprint;
        sp = p.state==='injured' ? (sprint?5.6:3.4) : (sprint?CONFIG.sprint:CONFIG.walk);
      }
    }
    if(p.boostT>0) sp*=1.5;
    if(p.stunT>0 && !p.isKiller) sp=0;

    const len = Math.hypot(p.desiredX, p.desiredZ);
    if(len>0.05){
      const vx = p.desiredX/len*Math.min(len,1)*sp, vz = p.desiredZ/len*Math.min(len,1)*sp;
      p.pos.x += vx*dt; p.pos.z += vz*dt;
      collideCircle(p.pos, p.isKiller?CONFIG.killerRadius:0.4, this.W);
      p.yaw = lerpAngle(p.yaw, Math.atan2(vx,vz), Math.min(1,dt*10));
    }
    if(!p.isLocal){
      p.model.group.position.set(p.pos.x, p.state==='downed'?-0.62:0, p.pos.z);
      p.model.group.rotation.y = p.yaw;
      if(p.state==='downed'){ p.model.torso.rotation.x=1.25; }
      else { p.model.torso.rotation.x=0; }
    }
    const moving = len>0.05;
    animateHumanoid(p.model, moving, sp, dt, p.model.attackT>0 && p.attackCd>CONFIG.hitCooldown-0.5);
  }

  _updateAI(dt){
    for(const p of this.players){
      if(!p.isBot) continue;
      botThink(p, dt, this);
      if(p.botAction){
        const A = p.botAction;
        if(A==='repair'){ const r=this._finishAction(p,'repair',dt); p.curBar=r; }
        else if(A==='rescue'){ const r=this._finishAction(p,'rescue',dt); p.curBar=r; }
        else if(A==='selfheal'){ const r=this._finishAction(p,'selfheal',dt); p.curBar=r; }
        else if(A==='board' && this.W.train.ready){ const r=this._finishAction(p,'board',dt); p.curBar=r; }
        else if(A==='drop') this._tryPallet(p);
        else if(A==='attack') this._attack(p);
        else if(A==='pickup'){
          for(const q of this.players){
            if(q.isKiller||q.state!=='downed') continue;
            if(distE(p,q)<2.2){ this._pickUp(p,q); break; }
          }
        }
        else if(A==='hook') this._hook(p.hookTarget && p.carrying ? p.carrying : p.carrying, p.hookTarget);
      } else p.curBar=null;
    }
  }

  _updateLocal(dt){
    const me=this.local;
    if(me.state==='dead'||me.state==='escaped'||me.state==='hooked') { return; }
    me.desiredX=0; me.desiredZ=0; me.wantSprint=false;
    if(me.stunT<=0){
      const k=this.keys;
      let mx=0,mz=0;
      if(k['KeyW']) mz-=1; if(k['KeyS']) mz+=1;
      if(k['KeyA']) mx-=1; if(k['KeyD']) mx+=1;
      me.wantSprint = !!k['ShiftLeft']||!!k['ShiftRight'];
      if(mx||mz){
        const fx=Math.sin(me.yaw), fz=Math.cos(me.yaw);
        const rx=-fz, rz=fx;
        me.desiredX = fx*(-mz)+rx*mx;
        me.desiredZ = fz*(-mz)+rz*mx;
      }
    }
    // удержание R / T
    const k=this.keys;
    if((k['KeyR']||k['KeyT']) && me.state!=='downed'){
      const ctx=this._contextAction(me);
      if(ctx.kind){
        const kk = k['KeyT']?'board':ctx.kind;
        if(kk!=='board' || this.W.train.ready){
          if(kk==='board') me.genTarget=null;
          if(ctx.target){
            if(ctx.kind==='repair') me.genTarget=ctx.target;
            if(ctx.kind==='rescue') me.rescueTarget=ctx.target;
            if(ctx.kind==='heal') me.healTarget=ctx.target;
            if(ctx.kind==='pickup'){ this._pickUp(me,ctx.target); this.keys['KeyR']=false; }
            if(ctx.kind==='hook'){ this._hook(me.carrying, ctx.target); this.keys['KeyR']=false; }
          }
          if(kk==='repair'||kk==='rescue'||kk==='heal'||kk==='selfheal'||kk==='board'){
            const r=this._finishAction(me, kk, dt);
            me.curBar=r;
          }
        }
      } else me.curBar=null;
    } else me.curBar=null;

    // Дарвин: самозалечивание с течением времени
    if(me.state==='injured' && me.char.id==='darwin' && !k['KeyR']){
      me.regenT += dt;
      if(me.regenT > 30){ me.regenT=0; me.state='ok'; this._flash('Раны затянулись'); }
    }
  }

  _updateHookTimer(dt){
    for(const p of this.players){
      if(p.state!=='hooked') continue;
      p.hookT -= dt;
      if(p.hookT<=0) this._kill(p);
    }
  }

  _checkEnd(){
    if(this.over) return;
    const surv = this.players.filter(p=>!p.isKiller);
    const active = surv.filter(p=>p.state!=='dead'&&p.state!=='escaped').length;
    const escaped = surv.filter(p=>p.state==='escaped').length;
    if(active===0){
      this.over = true;
      document.exitPointerLock && document.exitPointerLock();
      showResult(escaped, surv.length, this.mode);
    }
  }

  _hud(dt){
    const el = id=>document.getElementById(id);
    el('hudGens').textContent = 'Генераторы: '+this.doneGens+' / '+this.gensNeeded+
      (this.W.train.ready?' · ПОЕЗД ГОТОВ':'');
    const me=this.local;
    let hp='';
    this.players.forEach(p=>{
      if(p.isKiller) return;
      const col = p.state==='ok'?'#7adf8a':(p.state==='injured'?'#e0a050':(p.state==='downed'?'#e05050':'#666'));
      const mark = p.state==='escaped'?' ✈':(p.state==='dead'?' ✝':'');
      hp += '<span style="color:'+col+'">'+p.name+mark+'</span><br>';
    });
    el('hudHp').innerHTML = hp;
    if(me.isKiller){
      const carried = me.carrying ? ' · несёте: '+me.carrying.name : '';
      el('hudStatus').textContent = carried;
    }
    // подсказка действия
    let prompt='', bar=null;
    if(me.curBar){ bar=me.curBar; prompt=''; }
    else if(me.state!=='dead'&&me.state!=='escaped'&&me.state!=='hooked'){
      const ctx=this._contextAction(me);
      prompt=ctx.text;
    }
    el('hudPrompt').textContent = prompt;
    if(bar){ el('hudBarWrap').style.display='block'; el('hudBar').style.width=Math.min(100,bar[1])+'%'; el('hudBar').textContent=''; }
    else el('hudBarWrap').style.display='none';

    // страх и сердцебиение
    if(!me.isKiller){
      const killer = this.players.find(p=>p.isKiller);
      let danger=0;
      if(killer){
        const d = distE(killer,me);
        danger = Math.max(0, Math.min(1, 1-d/22));
        if(killer.state!=='dead') {
          el('dread').style.boxShadow = 'inset 0 0 220px 60px rgba(30,0,0,'+(danger*0.55)+')';
        }
      }
      Snd.heartbeat(dt, danger);
      // Ньютон: аура Доктора
      if(me.char.id==='newton' && killer){
        me.auraT = (me.auraT||0)+dt;
        if(me.auraT>20){
          me.auraT=0;
          if(!this.auraMesh){
            this.auraMesh = new THREE.Mesh(new THREE.SphereGeometry(0.7,12,12),
              new THREE.MeshBasicMaterial({color:0xd04040, depthTest:false, transparent:true, opacity:0.8}));
            this.auraMesh.renderOrder=999; this.scene.add(this.auraMesh);
            this.auraT2=0;
          }
          this.auraMesh.position.set(killer.pos.x,1.4,killer.pos.z);
          this.auraMesh.visible=true; this.auraT2=3;
        }
      }
      if(this.auraT2!==undefined){
        this.auraT2-=dt;
        if(this.auraMesh) this.auraMesh.visible = this.auraT2>0;
      }
    }
  }

  _camera(dt){
    const me=this.local;
    const targetY = me.isKiller?2.0:1.65;
    const dir = new THREE.Vector3(Math.sin(me.yaw)*Math.cos(me.pitch), Math.sin(me.pitch), Math.cos(me.yaw)*Math.cos(me.pitch));
    const dist = me.isKiller?4.6:4.0;
    const target = new THREE.Vector3(me.pos.x, targetY, me.pos.z);
    this.camera.position.copy(target).addScaledVector(dir, -dist);
    this.camera.position.y = Math.max(0.8, this.camera.position.y);
    this.camera.lookAt(target.clone().addScaledVector(dir, 6));
    if(me.isLocal && me.state!=='hooked' && me.state!=='carried' && me.state!=='dead'){
      me.model.group.position.set(me.pos.x, me.state==='downed'?-0.62:0, me.pos.z);
      me.model.group.rotation.y = me.yaw;
      if(me.state==='downed') me.model.torso.rotation.x=1.25; else me.model.torso.rotation.x=0;
    }
  }

  _loop(){
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (performance.now()-this._last)/1000);
    this._last = performance.now();
    if(this.over) { this.renderer.render(this.scene, this.camera); return; }

    this._updateLocal(dt);
    this._updateAI(dt);
    for(const p of this.players) this._applyMovement(p, dt);
    this._updateHookTimer(dt);
    this._hud(dt);
    this._camera(dt);
    // мерцание фонарей
    for(const l of this.W.lamps){ l.intensity = 0.75+Math.sin(performance.now()*0.004+l.position.x)*0.15; }
    this.renderer.render(this.scene, this.camera);
    this._checkEnd();
  }
}
