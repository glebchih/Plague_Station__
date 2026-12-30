/* Plague Station — модель персонажей и процедурные анимации */
window.PSModels = (function(){
  function R(a,b){ return a+Math.random()*(b-a); }
  function M(c, r, m){
    return new THREE.MeshStandardMaterial({ color:c, roughness:(r!==undefined?r:.85), metalness:(m||0) });
  }
  function box(w,h,d,mat){ return new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat); }
  function cyl(rt,rb,h,seg,mat){ return new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||10), mat); }
  function sph(r,mat,seg){ return new THREE.Mesh(new THREE.SphereGeometry(r, seg||14, seg||12), mat); }
  function cast(m){ m.castShadow = true; return m; }

  /* ---------- Человек (выживший) ---------- */
  function human(cfg){
    cfg = cfg || {};
    var g = new THREE.Group();
    var skin = M(cfg.skin||'#caa27c', .75);
    var coat = M(cfg.coat||'#4a4a4a', .9);
    var pantsM = M(cfg.pants||'#33302c', .9);
    var boots = M(cfg.boots||'#201b16', .8);
    var hairM = M(cfg.hair||'#3a2c1e', .95);

    var hipY = 0.92;
    // ноги
    function leg(side){
      var p = new THREE.Group(); p.position.set(side*.11, hipY, 0);
      var up = cast(box(.13,.44,.15, pantsM)); up.position.y = -.22; p.add(up);
      var lo = new THREE.Group(); lo.position.y = -.44;
      var shin = cast(box(.115,.4,.14, pantsM)); shin.position.y = -.2; lo.add(shin);
      var foot = cast(box(.13,.09,.3, boots)); foot.position.set(0,-.435,.06); lo.add(foot);
      p.add(lo); g.add(p);
      return { p:p, lo:lo };
    }
    var legL = leg(-1), legR = leg(1);

    // корпус
    var torso = new THREE.Group(); torso.position.y = hipY; g.add(torso);
    var chest = cast(box(.44,.6,.26, coat)); chest.position.y = .3; torso.add(chest);

    // детали одежды поверх (жилет, галстук, пуговицы)
    if(cfg.details) cfg.details(torso, M);

    // голова
    var head = new THREE.Group(); head.position.y = .66; torso.add(head);
    var neck = cyl(.05,.06,.1,8, skin); neck.position.y = -.02; head.add(neck);
    var skull = cast(box(.26,.28,.27, skin)); skull.position.y = .17; head.add(skull);
    // глаза
    var eyeM = M('#141210', .4);
    var eL = box(.045,.045,.02, eyeM); eL.position.set(-.065,.19,.135); head.add(eL);
    var eR = box(.045,.045,.02, eyeM); eR.position.set( .065,.19,.135); head.add(eR);
    // нос
    var nose = box(.04,.07,.05, skin); nose.position.set(0,.13,.14); head.add(nose);
    // усы/борода
    if(cfg.mustache){
      var mus = box(.14,.035,.03, M('#3a2c1c',1)); mus.position.set(0,.075,.14); head.add(mus);
    }
    if(cfg.beard){
      var brd = box(.2,.12,.05, M(cfg.beardColor||'#5a4a38',1)); brd.position.set(0,.05,.125); head.add(brd);
    }
    // волосы
    if(cfg.hat){
      var brim = cyl(.26,.26,.03,16, hairM); brim.position.y = .32; head.add(brim);
      var top = cyl(.15,.13,.13,12, hairM); top.position.y = .38; head.add(top);
    } else if(cfg.hair){
      var hh = box(.27,.1,.28, hairM); hh.position.y = .3; head.add(hh);
      var hb = box(.27,.16,.05, hairM); hb.position.set(0,.26,-.13); head.add(hb);
    }
    if(cfg.glasses){
      var gm = M('#1c1c1c', .4, .6);
      var gl = new THREE.Mesh(new THREE.TorusGeometry(.05,.008,6,14), gm); gl.position.set(-.065,.19,.15); head.add(gl);
      var gr = new THREE.Mesh(new THREE.TorusGeometry(.05,.008,6,14), gm); gr.position.set(.065,.19,.15); head.add(gr);
      var br2 = box(.05,.01,.01, gm); br2.position.set(0,.19,.15); head.add(br2);
    }

    // руки
    function arm(side){
      var p = new THREE.Group(); p.position.set(side*.245, .56, 0); torso.add(p);
      var up = cast(box(.12,.32,.13, coat)); up.position.y = -.16; p.add(up);
      var lo = new THREE.Group(); lo.position.y = -.32;
      var fore = cast(box(.105,.28,.11, cfg.sleeves?coat:skin)); fore.position.y = -.14; lo.add(fore);
      var hand = cast(box(.09,.09,.1, skin)); hand.position.y = -.3; lo.add(hand);
      p.add(lo);
      return { p:p, lo:lo };
    }
    var armL = arm(-1), armR = arm(1);

    g.userData.parts = { torso:torso, head:head, armL:armL, armR:armR, legL:legL, legR:legR, hipY:hipY };
    g.userData.animT = Math.random()*10;
    return g;
  }

  /* ---------- Чумной доктор ---------- */
  function doctor(){
    var g = new THREE.Group();
    var cloak = M('#1b1a19', .95);
    var leather = M('#2a221c', .8);
    var brimM = M('#141312', .9);

    var hipY = 1.0;
    // мантия-юбка
    var skirt = cast(cyl(.32,.55,1.05,12, cloak)); skirt.position.y = hipY-.5; g.add(skirt);
    // корпус
    var torso = new THREE.Group(); torso.position.y = hipY; g.add(torso);
    var chest = cast(cyl(.26,.33,.62,10, cloak)); chest.position.y = .31; torso.add(chest);
    var collar = cast(cyl(.3,.22,.16,10, cloak)); collar.position.y = .68; torso.add(collar);
    // пояс/ремни
    var belt = cyl(.3,.3,.05,12, leather); belt.position.y = .08; torso.add(belt);
    // голова: маска с клювом
    var head = new THREE.Group(); head.position.y = .74; torso.add(head);
    var mask = cast(sph(.19, leather)); mask.scale.set(1,1.15,.9); mask.position.y = .1; head.add(mask);
    var beak = cast(new THREE.Mesh(new THREE.ConeGeometry(.09,.42,10), leather));
    beak.rotation.x = Math.PI/2 - .28; beak.position.set(0,.06,.3); head.add(beak);
    // стеклянные глаза со свечением
    var lensM = new THREE.MeshStandardMaterial({ color:'#0e2416', emissive:'#2bff6a', emissiveIntensity:1.2, roughness:.2, metalness:.1 });
    var eyeL = cyl(.05,.05,.03,12, lensM); eyeL.rotation.x = Math.PI/2; eyeL.position.set(-.085,.14,.155); head.add(eyeL);
    var eyeR = cyl(.05,.05,.03,12, lensM); eyeR.rotation.x = Math.PI/2; eyeR.position.set( .085,.14,.155); head.add(eyeR);
    var eyeLight = new THREE.PointLight('#3aff70', .5, 3); eyeLight.position.set(0,.14,.4); head.add(eyeLight);
    // шляпа
    var brim = cyl(.4,.4,.03,18, brimM); brim.position.y = .3; head.add(brim);
    var crown = cyl(.19,.16,.2,14, brimM); crown.position.y = .4; head.add(crown);
    var band = cyl(.195,.195,.05,14, M('#3a2c14',.9)); band.position.y = .34; head.add(band);

    // руки в рукавах-мантиях
    function arm(side){
      var p = new THREE.Group(); p.position.set(side*.3, .56, 0); torso.add(p);
      var up = cast(cyl(.09,.07,.3,8, cloak)); up.position.y = -.15; p.add(up);
      var lo = new THREE.Group(); lo.position.y = -.3;
      var fore = cast(cyl(.07,.05,.3,8, cloak)); fore.position.y = -.15; lo.add(fore);
      var hand = cast(box(.09,.11,.1, M('#1a1512',.8))); hand.position.y = -.34; lo.add(hand);
      p.add(lo);
      return { p:p, lo:lo };
    }
    var armL = arm(-1), armR = arm(1);
    // нож в руке (обрез/скальпель-крюк)
    var blade = box(.04,.5,.02, M('#8a8a88',.35,.9)); blade.position.set(0,-.6,.1); armR.lo.add(blade);
    var hilt = box(.05,.12,.05, M('#2a1c10',.9)); hilt.position.set(0,-.38,.1); armR.lo.add(hilt);

    g.userData.parts = { torso:torso, head:head, armL:armL, armR:armR, legL:null, legR:null, hipY:hipY };
    g.userData.animT = 0;
    return g;
  }

  /* ---------- Пресетные персонажи ---------- */
  function einstein(){ return human({
    skin:'#d8b48c', coat:'#565b60', pants:'#3d3f42', boots:'#1d1a16', hair:'#7d7a72', mustache:true, glasses:true,
    sleeves:true, details: function(t){
      var vest = box(.36,.42,.02, M('#4a453e',.9)); vest.position.set(0,.3,.135); t.add(vest);
      var tie = box(.05,.22,.02, M('#5e1c22',.85)); tie.position.set(0,.44,.15); t.add(tie);
      for(var i=0;i<5;i++){ var b = cyl(.012,.012,.012,8, M('#c8c0a8',.4,.4)); b.rotation.x=Math.PI/2; b.position.set(0,.42-i*.075,.15); t.add(b); }
    }});
  }
  function newton(){ return human({
    skin:'#d2b28e', coat:'#5e4a30', pants:'#4a3a28', boots:'#241c12', hair:'#cfc7b4', sleeves:true,
    details: function(t){
      var cravat = box(.08,.14,.03, M('#b8b0a0',.9)); cravat.position.set(0,.5,.15); t.add(cravat);
    }});
  }
  function tesla(){ return human({
    skin:'#d8b48c', coat:'#2c3444', pants:'#232830', boots:'#1a1814', hair:'#14110c', mustache:true, sleeves:true,
    details: function(t){
      var vest = box(.37,.4,.02, M('#23262e',.9)); vest.position.set(0,.3,.135); t.add(vest);
      var tie = box(.05,.24,.02, M('#1a1a1e',.9)); tie.position.set(0,.43,.15); t.add(tie);
    }});
  }
  function darwin(){ return human({
    skin:'#cfa987', coat:'#8a7a58', pants:'#4e4436', boots:'#2a2118', hair:'#6a5a44', beard:true, beardColor:'#6a5a44', sleeves:true,
    details: function(t){
      var vest = box(.37,.4,.02, M('#6a5e44',.9)); vest.position.set(0,.3,.135); t.add(vest);
    }});
  }

  function byId(id){
    if(id==='einstein') return einstein();
    if(id==='newton') return newton();
    if(id==='tesla') return tesla();
    if(id==='darwin') return darwin();
    return einstein();
  }

  /* ---------- Процедурная анимация ---------- */
  // mode: idle|walk|run|repair|attack|hooked|carried|downed|wiggle|stun
  // st = { t, phase01 } ; возврат: применяет позу к parts
  function pose(parts, mode, t, phase01){
    if(!parts) return;
    var T = parts.torso, H = parts.head, AL = parts.armL, AR = parts.armR, LL = parts.legL, LR = parts.legR;
    var breath = Math.sin(t*1.7)*.02;
    // сброс
    if(T){ T.rotation.set(0,0,0); T.position.y = parts.hipY; }
    if(H){ H.rotation.set(0,0,0); }
    [AL,AR].forEach(function(a){ if(a){ a.p.rotation.set(0,0,0); a.lo.rotation.x = 0; } });
    [LL,LR].forEach(function(l){ if(l){ l.p.rotation.set(0,0,0); l.lo.rotation.x = 0; } });

    if(mode==='idle'){
      if(T){ T.rotation.x = breath*.5; }
      if(AL){ AL.p.rotation.x = .08+breath; AL.p.rotation.z = .06; }
      if(AR){ AR.p.rotation.x = .08+breath; AR.p.rotation.z = -.06; }
      if(H){ H.rotation.x = breath*.6; }
    }
    else if(mode==='walk' || mode==='run'){
      var run = mode==='run';
      var s = Math.sin(t*(run?11:7)), c = Math.cos(t*(run?11:7));
      var amp = run? .85 : .5;
      if(LL){ LL.p.rotation.x = s*amp; LL.lo.rotation.x = Math.max(0,-s)*amp*.9; }
      if(LR){ LR.p.rotation.x = -s*amp; LR.lo.rotation.x = Math.max(0,s)*amp*.9; }
      if(AL){ AL.p.rotation.x = -s*amp*.8; AL.lo.rotation.x = -.3-Math.abs(s)*.2; }
      if(AR){ AR.p.rotation.x = s*amp*.8; AR.lo.rotation.x = -.3-Math.abs(s)*.2; }
      if(T){ T.rotation.x = run? .22 : .06; T.position.y = parts.hipY + Math.abs(c)*(run? .05 : .025); T.rotation.z = s*(run? .05 : .02); }
      if(H){ H.rotation.x = run? -.08 : 0; }
      if(run){ // наклон корпуса при повороте
        if(T) T.rotation.z += s*.03;
      }
    }
    else if(mode==='repair'){
      if(T){ T.rotation.x = .35; T.position.y = parts.hipY - .16; }
      if(AL){ AL.p.rotation.x = -1.15; AL.p.rotation.z = .3; AL.lo.rotation.x = -1.0 + Math.sin(t*9)*.35; }
      if(AR){ AR.p.rotation.x = -1.15; AR.p.rotation.z = -.3; AR.lo.rotation.x = -1.0 + Math.cos(t*9)*.35; }
      if(LL){ LL.p.rotation.x = .5; LL.lo.rotation.x = -.9; }
      if(LR){ LR.p.rotation.x = -.4; LR.lo.rotation.x = .5; }
      if(H){ H.rotation.x = -.35; }
    }
    else if(mode==='attack'){
      var p = phase01||0;
      // 0..0.35 замах вверх, 0.35..0.55 удар вниз, дальше возврат
      var armX;
      if(p < .35) armX = -(p/.35)*2.3;
      else if(p < .55) armX = -2.3 + ((p-.35)/.2)*3.1;
      else armX = .8 - ((p-.55)/.45)*.9;
      if(AR){ AR.p.rotation.x = armX; AR.lo.rotation.x = -.2; }
      if(T){ T.rotation.y = -.4*(1-p) + .3*p; T.rotation.x = .15; }
      if(AL){ AL.p.rotation.x = -.4; AL.lo.rotation.x = -.6; }
      if(LL){ LL.p.rotation.x = -.25; }
      if(LR){ LR.p.rotation.x = .25; }
    }
    else if(mode==='hooked'){
      var wig = Math.sin(t*5)*.12;
      if(AL){ AL.p.rotation.x = -2.6; AL.p.rotation.z = .2; }
      if(AR){ AR.p.rotation.x = -2.6; AR.p.rotation.z = -.2; }
      if(LL){ LL.p.rotation.x = .35+wig; LL.lo.rotation.x = -.55; }
      if(LR){ LR.p.rotation.x = .2-wig; LR.lo.rotation.x = -.4; }
      if(H){ H.rotation.x = .5; }
      if(T){ T.rotation.x = -.1; }
    }
    else if(mode==='carried'){
      // поза через весь объект задается снаружи; руки свисают
      if(AL){ AL.p.rotation.x = -.9+Math.sin(t*3)*.15; AL.lo.rotation.x = -.4; }
      if(AR){ AR.p.rotation.x = -.9-Math.sin(t*3)*.15; AR.lo.rotation.x = -.4; }
      if(LL){ LL.p.rotation.x = .3; LL.lo.rotation.x = -.7; }
      if(LR){ LR.p.rotation.x = -.15; LR.lo.rotation.x = -.5; }
      if(H){ H.rotation.x = .35; }
    }
    else if(mode==='downed'){
      if(T){ T.rotation.x = 1.35; T.position.y = .5; }
      if(AL){ AL.p.rotation.x = -1.1+Math.sin(t*4)*.4; }
      if(AR){ AR.p.rotation.x = -1.1-Math.sin(t*4)*.4; }
      if(LL){ LL.p.rotation.x = -.4+Math.sin(t*4+1)*.3; LL.lo.rotation.x = -.8; }
      if(LR){ LR.p.rotation.x = -.4-Math.sin(t*4+1)*.3; LR.lo.rotation.x = -.8; }
    }
    else if(mode==='wiggle'){
      var w2 = Math.sin(t*14)*.3;
      if(T){ T.rotation.z = w2*.4; }
      if(AL){ AL.p.rotation.z = .5+w2; }
      if(AR){ AR.p.rotation.z = -.5+w2; }
      if(LL){ LL.p.rotation.z = w2*.3; }
      if(LR){ LR.p.rotation.z = w2*.3; }
      if(H){ H.rotation.z = w2*.5; }
    }
    else if(mode==='stun'){
      var wob = Math.sin(t*9)*.2;
      if(T){ T.rotation.z = wob; T.rotation.x = .3; }
      if(H){ H.rotation.z = wob*1.4; }
      if(AL){ AL.p.rotation.z = .5+wob*.5; }
      if(AR){ AR.p.rotation.z = -.5+wob*.5; }
    }
  }

  return { human:human, doctor:doctor, byId:byId, pose:pose };
})();
