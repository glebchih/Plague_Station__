/* Plague Station — игровой движок (Three.js) */
window.PSGame = (function(){
  'use strict';
  var T = THREE; // будет ссылка на THREE

  /* ======== СЛУЖЕБНОЕ ======== */
  function R(a,b){ return a+Math.random()*(b-a); }
  function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
  function lerp(a,b,t){ return a+(b-a)*t; }
  function lerpAngle(a,b,t){
    var d = ((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;
    return a+d*t;
  }
  function dist2(ax,az,bx,bz){ var dx=ax-bx, dz=az-bz; return Math.sqrt(dx*dx+dz*dz); }

  /* ======== СОСТОЯНИЕ ======== */
  var renderer, scene, camera, clock, running=false, rafId=0;
  var G = null; // состояние партии

  var CFG = {
    bound: 58,
    gensNeed: 5,
    survWalk: 3.2, survRun: 5.6, survCrouch: 1.5,
    docSpeed: 4.8, docCarry: 3.6,
    genTime: 14, rescueTime: 2.4, healTime: 4,
    attackRange: 2.3, attackCD: 1.15,
    hookTime: 45, bleedTime: 55,
    palletStun: 2.6
  };

  var DIFF = {
    easy:   { speed:.92, repair:.8,  vision:11, forget:2.2, react:.6,  skill:.35 },
    normal: { speed:1.0, repair:1.0,  vision:15, forget:4.0, react:.25, skill:.6 },
    hard:   { speed:1.06, repair:1.25, vision:18, forget:6.0, react:.08, skill:.85 }
  };

  var CHARS = {
    einstein: { name:'Альберт Эйнштейн', ability:'Гений теории: чинит генераторы на 30% быстрее.', repairMult:1.3 },
    newton:   { name:'Исаак Ньютон', ability:'Видение: видит Чумного доктора сквозь стены в радиусе 40 м.', aura:40 },
    tesla:    { name:'Никола Тесла', ability:'Разряд: после оглушения доктора паллетой получает рывок скорости на 4 с.', boost:4 },
    darwin:   { name:'Чарльз Дарвин', ability:'Выживание: может подняться с земли сам — клавиша G (1 раз за матч).', selfRevive:true }
  };
  var BOT_NAMES = ['einstein','newton','tesla','darwin'];

  /* ======== ПОСТРОЕНИЕ МИРА ======== */
  function buildScene(){
    scene = new T.Scene();
    scene.background = new T.Color('#0a0d12');
    scene.fog = new T.FogExp2('#0a0d14', 0.028);

    camera = new T.PerspectiveCamera(70, innerWidth/innerHeight, .1, 220);
    camera.position.set(0,3,6);

    var hemi = new T.HemisphereLight('#3b4a5a', '#0c0f0a', .5);
    scene.add(hemi);
    var moon = new T.DirectionalLight('#7c8fb0', .5);
    moon.position.set(-30, 40, -20);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048,2048);
    moon.shadow.camera.left=-70; moon.shadow.camera.right=70;
    moon.shadow.camera.top=70; moon.shadow.camera.bottom=-70;
    moon.shadow.camera.far=140;
    scene.add(moon);
    scene.add(moon.target);

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    if(T.sRGBEncoding) renderer.outputEncoding = T.sRGBEncoding;

    // луна на небе
    var moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ color:'#cfd8e8', transparent:true, opacity:.9 }));
    moonSprite.scale.set(14,14,1); moonSprite.position.set(-90,55,-120);
    scene.add(moonSprite);

    // земля
    var groundMat = new T.MeshStandardMaterial({ map:PSTex.ground(), roughness:1 });
    var ground = new T.Mesh(new T.PlaneGeometry(140,140), groundMat);
    ground.rotation.x = -Math.PI/2;
    ground.receiveShadow = true;
    scene.add(ground);

    // рельсы
    buildRails();

    // вокзал
    buildStation();

    // дома
    [[-35,-10,.6],[10,35,-.4],[-6,-22,.2]].forEach(function(h){ buildHouse(h[0],h[1],h[2]); });

    // деревья
    for(var i=0;i<46;i++){
      var tx=R(-55,55), tz=R(-55,55);
      if(Math.abs(tx-22)<5 || nearAny(tx,tz,GPOS,6) || nearAny(tx,tz,HPOS,6)) { i--; continue; }
      buildTree(tx,tz);
    }
    // камни, бочки, ящики, трава
    for(var k=0;k<26;k++) buildRock(R(-56,56),R(-56,56));
    for(var k2=0;k2<18;k2++) buildBarrel(R(-50,50),R(-50,50));
    for(var k3=0;k3<40;k3++) buildCrate(R(-52,52),R(-52,52));
    for(var k4=0;k4<160;k4++) buildGrass(R(-56,56),R(-56,56));

    // туманные спрайты
    for(var f=0;f<14;f++){
      var fogSpr = new T.Sprite(new T.SpriteMaterial({ map:PSTex.fog(), transparent:true, opacity:R(.1,.28), depthWrite:false }));
      fogSpr.scale.set(R(18,36),R(6,12),1);
      fogSpr.position.set(R(-55,55),R(2,6),R(-55,55));
      fogSpr.userData.drift = R(.1,.4);
      scene.add(fogSpr);
      G.fogSprites.push(fogSpr);
    }

    // лампы
    var lampPts = [[24,-20],[24,-38],[18,-28],[-35,-10],[10,35],[-6,-22],[0,10],[40,0],[-40,20]];
    lampPts.forEach(function(p){ buildLamp(p[0],p[1]); });

    // генераторы, крюки, паллеты, калитка, поезд
    buildGens(); buildHooks(); buildPallets(); buildTrain(); buildGate();
  }

  var GPOS = [[-40,-40],[40,-30],[-30,20],[35,25],[0,-45],[-15,45],[45,-5]];
  var HPOS = [[-20,-30],[-45,-20],[-10,0],[15,-15],[30,10],[-25,35],[5,25],[45,30],[-40,5],[20,45],[-12,-45],[35,-42]];
  var PALPOS = [[-28,-34,0],[-36,4,.5],[-16,8,.2],[12,-22,1],[28,18,.4],[44,12,0],[-8,42,1],[24,42,.3],[-42,28,1],[8,-40,.6],[48,-24,1],[-18,-14,.9]];
  var HPOS_HOUSE = [[-35,-10],[10,35],[-6,-22]];

  function nearAny(x,z,list,r){
    for(var i=0;i<list.length;i++) if(dist2(x,z,list[i][0],list[i][1])<r) return true;
    return false;
  }

  function addObstacle(x,z,r){ G.obstacles.push({x:x,z:z,r:r}); }

  function buildRails(){
    var rustM = new T.MeshStandardMaterial({ map:PSTex.rust(), roughness:.7, metalness:.5 });
    var woodM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    for(var z=-64; z<=64; z+=2.2){
      var sl = new T.Mesh(new T.BoxGeometry(2.6,.14,.5), woodM);
      sl.position.set(22,.07,z); sl.castShadow=true; scene.add(sl);
    }
    [-.9,.9].forEach(function(off){
      var rail = new T.Mesh(new T.BoxGeometry(.14,.16,132), rustM);
      rail.position.set(22+off,.18,0); rail.castShadow=true; scene.add(rail);
    });
  }

  function buildStation(){
    var brickM = new T.MeshStandardMaterial({ map:PSTex.brick(), roughness:.95 });
    var woodM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    var roofM = new T.MeshStandardMaterial({ color:'#2a2320', roughness:.9 });

    // стены с проломом (две половины)
    var w1 = new T.Mesh(new T.BoxGeometry(12,7,.5), brickM); w1.position.set(30,3.5,-40); w1.castShadow=true;
    var w2 = w1.clone(); w2.position.set(30,3.5,-28);
    var back = new T.Mesh(new T.BoxGeometry(.5,7,12), brickM); back.position.set(36,3.5,-34);
    var frontL = new T.Mesh(new T.BoxGeometry(.5,7,6), brickM); frontL.position.set(24,3.5,-31.2);
    var frontR = frontL.clone(); frontR.position.set(24,3.5,-36.8);
    var col1 = w1.clone(); col1.scale.set(.15,1,2.5); col1.position.set(24,3.5,-34);
    [w1,w2,back,frontL,frontR,col1].forEach(function(m){ m.castShadow=true; m.receiveShadow=true; scene.add(m); });
    addObstacle(30,-40,4.4); addObstacle(30,-28,4.4); addObstacle(36,-34,3.2);
    addObstacle(24,-31.2,2.2); addObstacle(24,-36.8,2.2);

    // крыша
    var roof = new T.Mesh(new T.CylinderGeometry(.1,9.5,14,4), roofM);
    roof.rotation.z = Math.PI/2; roof.rotation.y = Math.PI/2;
    roof.position.set(30,8.4,-34); roof.scale.set(1,.9,1); roof.castShadow=true;
    scene.add(roof);

    // окна со слабым светом
    var winM = new T.MeshStandardMaterial({ color:'#0d0a06', emissive:'#8a5a1a', emissiveIntensity:.35 });
    [[31,-39.7],[33,-39.7],[31,-28.3],[33,-28.3]].forEach(function(p){
      var win = new T.Mesh(new T.PlaneGeometry(1.2,1.6), winM);
      win.position.set(p[0],3.4,p[1]);
      if(p[1]<-34){ win.rotation.y=Math.PI; }
      scene.add(win);
    });

    // перрон
    var plat = new T.Mesh(new T.BoxGeometry(4.4,.5,16), woodM);
    plat.position.set(19.2,.25,-34); plat.receiveShadow=true; plat.castShadow=true;
    scene.add(plat);
    addObstacle(19.2,-34,0); // платформа — не мешает ходить (низкая), не добавляем в препятствия
    // столбы навеса
    for(var i=0;i<4;i++){
      var pole = new T.Mesh(new T.CylinderGeometry(.09,.11,3.6,8), woodM);
      pole.position.set(17.6,1.9,-27-i*4.6); pole.castShadow=true; scene.add(pole);
    }
    var canopy = new T.Mesh(new T.BoxGeometry(3.6,.2,16.4), roofM);
    canopy.position.set(17.6,3.7,-33.5); canopy.castShadow=true; scene.add(canopy);

    // скамейки
    for(var b=0;b<3;b++){
      var bench = new T.Mesh(new T.BoxGeometry(1.8,.5,.5), woodM);
      bench.position.set(18.6,.55,-26-b*5); bench.castShadow=true; scene.add(bench);
    }
  }

  function buildTrain(){
    var metal = new T.MeshStandardMaterial({ map:PSTex.trainMetal(), roughness:.6, metalness:.5 });
    var dark = new T.MeshStandardMaterial({ color:'#1a1a18', roughness:.8, metalness:.3 });
    var red = new T.MeshStandardMaterial({ color:'#4a1c14', roughness:.7 });
    var glassM = new T.MeshStandardMaterial({ color:'#1a1f16', emissive:'#c8d8b0', emissiveIntensity:.0 });

    var loco = new T.Group();
    var boiler = new T.Mesh(new T.CylinderGeometry(1.15,1.15,5.4,14), metal);
    boiler.rotation.x = Math.PI/2; boiler.position.set(0,1.9,1.6); boiler.castShadow=true; loco.add(boiler);
    var cab = new T.Mesh(new T.BoxGeometry(2.5,2.6,2.4), metal);
    cab.position.set(0,2.2,-1.9); cab.castShadow=true; loco.add(cab);
    var cabRoof = new T.Mesh(new T.BoxGeometry(2.9,.2,2.9), red);
    cabRoof.position.set(0,3.6,-1.9); loco.add(cabRoof);
    var chimney = new T.Mesh(new T.CylinderGeometry(.28,.4,1.1,10), dark);
    chimney.position.set(0,4.1,3.4); loco.add(chimney);
    for(var w=0;w<6;w++){
      var wheel = new T.Mesh(new T.CylinderGeometry(.55,.55,.22,14), dark);
      wheel.rotation.z = Math.PI/2;
      wheel.position.set(w%2? -1.05:1.05, .55, 2.4 - Math.floor(w/2)*2.0);
      loco.add(wheel);
    }
    var headlamp = new T.Mesh(new T.CylinderGeometry(.3,.34,.5,10), dark);
    headlamp.rotation.x = Math.PI/2; headlamp.position.set(0,3.0,4.3); loco.add(headlamp);
    var headLight = new T.SpotLight('#ffe9b0', 0, 30, .5, .5);
    headLight.position.set(0,3,4.4); headLight.target.position.set(0,.5,20); loco.add(headLight); loco.add(headLight.target);
    var nose = new T.Mesh(new T.ConeGeometry(1.1,1.4,14), metal);
    nose.rotation.x = Math.PI/2; nose.position.set(0,1.9,4.5); loco.add(nose);

    loco.position.set(22,0,-24);
    loco.rotation.y = 0; // смотрит в +z (на карту)
    scene.add(loco);
    G.train = { group:loco, departed:false, depT:0, headLight:headLight, glassM:glassM, ready:false };
    G.obstacles.push({x:22,z:-24,r:2.6, train:true});

    // рычаг на перроне
    var leverG = new T.Group();
    var stand = new T.Mesh(new T.BoxGeometry(.4,.9,.3), metal); stand.position.y=.45; stand.castShadow=true; leverG.add(stand);
    var stick = new T.Mesh(new T.CylinderGeometry(.05,.05,1.1,8), new T.MeshStandardMaterial({ color:'#7a2a1c', roughness:.7 }));
    stick.position.set(0,1.2,0); stick.rotation.z=.5; stick.castShadow=true; leverG.add(stick);
    var knob = new T.Mesh(new T.SphereGeometry(.12,10,8), new T.MeshStandardMaterial({ color:'#c8b060', roughness:.5, metalness:.6 }));
    knob.position.set(-.5,1.7,0); leverG.add(knob);
    leverG.position.set(17.6,0,-28);
    scene.add(leverG);
    G.lever = leverG;
  }

  function buildGate(){
    // выходные ворота у края карты (юг), декоративные + костёр
    var woodM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    for(var s=-1;s<=1;s+=2){
      var post = new T.Mesh(new T.CylinderGeometry(.14,.16,4.2,8), woodM);
      post.position.set(s*2.2, 2.1, -58); post.castShadow=true; scene.add(post);
    }
    var arch = new T.Mesh(new T.BoxGeometry(5.2,.4,.5), woodM);
    arch.position.set(0,4.2,-58); scene.add(arch);
    var sign = new T.Mesh(new T.PlaneGeometry(3.4,.9), new T.MeshStandardMaterial({ color:'#1c1712', roughness:.9 }));
    sign.position.set(0,3.6,-57.7); scene.add(sign);
    addObstacle(-2.2,-58,.6); addObstacle(2.2,-58,.6);
    // костёр у ворот
    var fire = new T.PointLight('#ff7a2a', 1.2, 12);
    fire.position.set(5,1,-55); scene.add(fire); G.fires.push(fire);
    var logM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:1 });
    for(var l=0;l<4;l++){
      var lg = new T.Mesh(new T.CylinderGeometry(.09,.11,1.2,6), logM);
      lg.rotation.z = R(-.9,.9); lg.rotation.x = R(-.4,.4);
      lg.position.set(5+R(-.4,.4),.15,-55+R(-.4,.4)); lg.castShadow=true; scene.add(lg);
    }
    var flameM = new T.MeshStandardMaterial({ color:'#ff8a2a', emissive:'#ff6a10', emissiveIntensity:1.6, transparent:true, opacity:.85 });
    var flame = new T.Mesh(new T.ConeGeometry(.5,1.2,8), flameM);
    flame.position.set(5,.7,-55); scene.add(flame); G.flames.push(flame);
  }

  function buildHouse(x,z,rot){
    var brickM = new T.MeshStandardMaterial({ map:PSTex.brick(), roughness:.95 });
    var woodM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    var roofM = new T.MeshStandardMaterial({ color:'#241e1a', roughness:.95 });
    var g = new T.Group();
    var w = 7, d = 6, h = 4.2, th = .4;
    // передняя стена с дверным проёмом
    var front = new T.Mesh(new T.BoxGeometry(w,h,th), brickM); front.position.set(0,h/2,-d/2);
    var holeW = 1.4;
    var fL = new T.Mesh(new T.BoxGeometry(w/2-holeW/2,h,th), brickM); fL.position.set(-(w/4+holeW/4),h/2,d/2);
    var fR = fL.clone(); fR.position.x = w/4+holeW/4;
    var fT = new T.Mesh(new T.BoxGeometry(holeW,h-2.4,th), brickM); fT.position.set(0,2.4+(h-2.4)/2,d/2);
    [front,fL,fR,fT].forEach(function(m){ m.castShadow=true; m.receiveShadow=true; g.add(m); });
    var back = new T.Mesh(new T.BoxGeometry(w,h,th), brickM); back.position.set(0,h/2,-d/2); back.castShadow=true; g.add(back);
    var left = new T.Mesh(new T.BoxGeometry(th,h,d), brickM); left.position.set(-w/2,h/2,0); left.castShadow=true; g.add(left);
    var right = left.clone(); right.position.x = w/2; g.add(right);
    // крыша
    var roof = new T.Mesh(new T.CylinderGeometry(.1,w*0.62, d*0.7, 4), roofM);
    roof.rotation.z = Math.PI/2; roof.rotation.y = Math.PI/2; roof.scale.set(1,1,1);
    roof.position.set(0,h+d*0.28,0); roof.castShadow=true; g.add(roof);
    // окна тусклые
    var winM = new T.MeshStandardMaterial({ color:'#0c0a06', emissive:'#7a4a14', emissiveIntensity:.3 });
    [[-w/4,h*.6,-d/2-.21],[w/4,h*.6,-d/2-.21]].forEach(function(p){
      var win = new T.Mesh(new T.PlaneGeometry(.9,1.1), winM);
      win.position.set(p[0],p[1],p[2]); g.add(win);
    });
    g.position.set(x,0,z); g.rotation.y = rot;
    scene.add(g);
    addObstacle(x,z,4.4);
  }

  function buildTree(x,z){
    var barkM = new T.MeshStandardMaterial({ map:PSTex.bark(), roughness:1 });
    var g = new T.Group();
    var h = R(5,9);
    var trunk = new T.Mesh(new T.CylinderGeometry(R(.2,.4),R(.5,.8),h,7), barkM);
    trunk.position.y = h/2; trunk.rotation.z = R(-.08,.08); trunk.castShadow=true; g.add(trunk);
    addObstacle(x,z,.7);
    // ветви
    var n = 4+((Math.random()*4)|0);
    for(var b=0;b<n;b++){
      var bl = R(1.4,3.2);
      var br = new T.Mesh(new T.CylinderGeometry(.03,.1,bl,5), barkM);
      br.position.y = h*R(.55,.95);
      br.rotation.z = R(.5,1.2)*(Math.random()<.5?1:-1);
      br.rotation.y = R(0,Math.PI*2);
      br.position.x = Math.sin(br.rotation.y)*bl/2*.7;
      br.position.z = Math.cos(br.rotation.y)*bl/2*.7;
      br.castShadow=true; g.add(br);
    }
    g.position.set(x,0,z);
    scene.add(g);
  }

  function buildRock(x,z){
    var m = new T.MeshStandardMaterial({ map:PSTex.stone(), roughness:1 });
    var r = R(.4,1.1);
    var rock = new T.Mesh(new T.DodecahedronGeometry(r,0), m);
    rock.position.set(x,r*.6,z); rock.rotation.set(R(0,3),R(0,3),R(0,3));
    rock.castShadow=true; scene.add(rock);
    addObstacle(x,z,r*.9);
  }
  function buildBarrel(x,z){
    if(nearAny(x,z,GPOS,3)||Math.abs(x-22)<3.4) return;
    var m = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.9 });
    var b = new T.Mesh(new T.CylinderGeometry(.45,.5,1.1,12), m);
    b.position.set(x,.55,z); b.castShadow=true; scene.add(b);
    var ring = new T.Mesh(new T.TorusGeometry(.5,.03,6,14), new T.MeshStandardMaterial({ color:'#3a3630', roughness:.6, metalness:.5 }));
    ring.rotation.x = Math.PI/2; ring.position.set(x,.95,z); scene.add(ring);
    addObstacle(x,z,.6);
  }
  function buildCrate(x,z){
    if(nearAny(x,z,GPOS,3)||Math.abs(x-22)<3.4) return;
    var m = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    var s = R(.7,1.2);
    var c = new T.Mesh(new T.BoxGeometry(s,s,s), m);
    c.position.set(x,s/2,z); c.rotation.y = R(0,Math.PI); c.castShadow=true; scene.add(c);
    addObstacle(x,z,s*.75);
  }
  function buildGrass(x,z){
    var m = new T.MeshStandardMaterial({ color:'#2c3a1e', roughness:1, side:T.DoubleSide });
    var g = new T.Mesh(new T.ConeGeometry(.16,R(.4,.9),4), m);
    g.position.set(x,.3,z); g.rotation.y = R(0,3); g.rotation.z = R(-.3,.3);
    scene.add(g);
  }
  function buildLamp(x,z){
    var g = new T.Group();
    var pole = new T.Mesh(new T.CylinderGeometry(.06,.09,3.4,8), new T.MeshStandardMaterial({ color:'#26241f', roughness:.8, metalness:.4 }));
    pole.position.y = 1.7; pole.castShadow=true; g.add(pole);
    var arm = new T.Mesh(new T.BoxGeometry(.6,.08,.08), pole.material);
    arm.position.set(.25,3.35,0); g.add(arm);
    var lampM = new T.MeshStandardMaterial({ color:'#ffdf9a', emissive:'#ffb84a', emissiveIntensity:1.4 });
    var lamp = new T.Mesh(new T.SphereGeometry(.16,10,8), lampM);
    lamp.position.set(.55,3.2,0); g.add(lamp);
    var light = new T.PointLight('#ffb45a', 1.0, 12, 2);
    light.position.set(.55,3.1,0); g.add(light);
    g.position.set(x,0,z);
    scene.add(g);
    G.lamps.push({ light:light, mat:lampM, base:1.0 });
  }

  function buildGens(){
    var rustM = new T.MeshStandardMaterial({ map:PSTex.rust(), roughness:.75, metalness:.5 });
    var dark = new T.MeshStandardMaterial({ color:'#1e1e1c', roughness:.7, metalness:.4 });
    GPOS.forEach(function(p){
      var g = new T.Group();
      var base = new T.Mesh(new T.BoxGeometry(1.7,1.15,1.25), rustM);
      base.position.y=.6; base.castShadow=true; g.add(base);
      var engine = new T.Mesh(new T.CylinderGeometry(.3,.3,.95,12), dark);
      engine.rotation.z = Math.PI/2; engine.position.set(0,1.45,0); engine.castShadow=true; g.add(engine);
      for(var c=0;c<2;c++){
        var cylP = new T.Mesh(new T.CylinderGeometry(.09,.09,.7,8), dark);
        cylP.position.set(c? .5:-.5, 1.0, .45); g.add(cylP);
      }
      var pipe = new T.Mesh(new T.CylinderGeometry(.06,.06,1.0,8), dark);
      pipe.rotation.x = Math.PI/2; pipe.position.set(0,1.75,.3); g.add(pipe);
      // лампочка-индикатор
      var bulbM = new T.MeshStandardMaterial({ color:'#3a2a10', emissive:'#000000', roughness:.4 });
      var bulb = new T.Mesh(new T.SphereGeometry(.11,10,8), bulbM);
      bulb.position.set(0,2.0,0); g.add(bulb);
      var light = new T.PointLight('#ffca5a', 0, 9, 2);
      light.position.set(0,2.2,0); g.add(light);
      g.position.set(p[0],0,p[1]); g.rotation.y = R(0,Math.PI*2);
      scene.add(g);
      addObstacle(p[0],p[1],1.3);
      G.gens.push({ group:g, bulbM:bulbM, light:light, done:false, progress:0, pos:{x:p[0],z:p[1]}, sparkT:0 });
    });
  }

  function buildHooks(){
    var rustM = new T.MeshStandardMaterial({ map:PSTex.rust(), roughness:.7, metalness:.5 });
    HPOS.forEach(function(p){
      var g = new T.Group();
      var base = new T.Mesh(new T.CylinderGeometry(.45,.55,.2,10), rustM);
      base.position.y=.1; base.castShadow=true; g.add(base);
      var pole = new T.Mesh(new T.CylinderGeometry(.06,.09,2.3,8), rustM);
      pole.position.y=1.25; pole.castShadow=true; g.add(pole);
      var arm = new T.Mesh(new T.TorusGeometry(.5,.05,8,16,Math.PI*.95), rustM);
      arm.rotation.y = Math.PI/2; arm.rotation.z = Math.PI/2 - Math.PI*.475;
      arm.position.set(0,2.25,.42); arm.castShadow=true; g.add(arm);
      // цепь
      var chain = new T.Mesh(new T.BoxGeometry(.04,.7,.04), rustM);
      chain.position.set(0,1.85,.9); g.add(chain);
      g.position.set(p[0],0,p[1]); g.rotation.y = R(0,Math.PI*2);
      scene.add(g);
      addObstacle(p[0],p[1],.5);
      G.hooks.push({ group:g, pos:{x:p[0],z:p[1]}, usedBy:null });
    });
  }

  function buildPallets(){
    var woodM = new T.MeshStandardMaterial({ map:PSTex.wood(), roughness:.95 });
    PALPOS.forEach(function(pp){
      var g = new T.Group();
      var board = new T.Mesh(new T.BoxGeometry(2.3,.16,.6), woodM);
      board.position.y = .5; board.castShadow=true; g.add(board);
      for(var b=0;b<2;b++){
        var leg = new T.Mesh(new T.BoxGeometry(.12,.9,.55), woodM);
        leg.position.set(b? .55:-.55, .45, -.35); leg.rotation.x = .35; leg.castShadow=true; g.add(leg);
      }
      g.position.set(pp[0],0,pp[1]); g.rotation.y = pp[2]*Math.PI;
      scene.add(g);
      G.pallets.push({ group:g, board:board, standing:true, broken:false, stunCD:0,
        pos:{x:pp[0],z:pp[1]}, obstIdx:-1, vaultCD:0 });
    });
  }

  /* ======== ПЕРСОНАЖИ ======== */
  function makeSurvivor(charId, isPlayer, botIdx){
    var mesh = PSModels.byId(charId);
    mesh.castShadow = true;
    scene.add(mesh);
    return {
      id: charId, name: CHARS[charId] ? CHARS[charId].name : 'Выживший',
      mesh: mesh, parts: mesh.userData.parts,
      x:0, z:0, yaw:R(0,Math.PI*2),
      health:2, state:'ok', // ok|downed|hooked|carried|escaped|dead
      hookRef:null, hookTimer:0, bleed:0,
      repairT:0, rescuing:0, healT:0, reviveUsed:false,
      isPlayer:isPlayer, ai:null, boostT:0, stamina:100,
      animT:R(0,10), moving:false, speedNow:0, atkAnim:0
    };
  }

  function makeDoctor(isPlayer){
    var mesh = PSModels.doctor();
    scene.add(mesh);
    return {
      mesh:mesh, parts:mesh.userData.parts,
      x:0, z:36, yaw:Math.PI,
      carrying:null, atkT:0, atkCD:0, stunT:0, animT:0, moving:false,
      isPlayer:isPlayer, ai:null, carryTarget:null
    };
  }

  /* ======== ВВОД ======== */
  var keys = {};
  function bindInput(){
    document.addEventListener('keydown', onKeyDown, false);
    document.addEventListener('keyup', function(e){ keys[e.code]=false; }, false);
    document.addEventListener('mousemove', onMouseMove, false);
    document.addEventListener('mousedown', onMouseDown, false);
    document.addEventListener('pointerlockchange', onPLChange, false);
    window.addEventListener('resize', onResize, false);
  }
  function onKeyDown(e){
    keys[e.code] = true;
    if(e.code==='Space') e.preventDefault();
    if(e.code==='Escape') return; // выход из pointer lock обрабатывает браузер
    // одиночные действия
    if(!G || G.paused) return;
    if(e.code==='Space') doSpace();
    if(e.code==='KeyT') doTrain();
    if(e.code==='KeyG') doG();
  }
  function onMouseMove(e){
    if(document.pointerLockElement !== renderer.domElement) return;
    G.camYaw -= e.movementX*.0024;
    G.camPitch = clamp(G.camPitch - e.movementY*.0022, -.45, 1.05);
  }
  function onMouseDown(){
    if(!G || G.over) return;
    if(document.pointerLockElement !== renderer.domElement && !G.paused){
      renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
    }
    PSAudio.resume();
  }
  function onPLChange(){
    if(!G || G.over) return;
    if(document.pointerLockElement !== renderer.domElement && !G.paused){
      setPause(true);
    }
  }
  function onResize(){
    if(!renderer) return;
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }

  /* ======== ДЕЙСТВИЯ ======== */
  function doSpace(){
    var p = G.player;
    // борьба на крюке
    if(p.state==='hooked'){ p.struggle = true; return; }
    if(p.state!=='ok' || p.carrying) return;
    // паллеты: опрокинуть или перепрыгнуть
    var pal = nearestPallet(p.x,p.z,2.0,true);
    if(pal){
      var doc = G.doctor;
      var dd = dist2(p.x,p.z,doc.x,doc.z);
      if(pal.standing && !pal.broken){
        if(dd < 5.5 && doc.stunT<=0){
          knockPallet(pal, p);
          return;
        } else {
          vaultPallet(pal, p);
          return;
        }
      } else if(!pal.standing && !pal.broken){
        vaultPallet(pal,p);
        return;
      }
    }
  }
  function nearestPallet(x,z,r,onlyStanding){
    var best=null, bd=1e9;
    G.pallets.forEach(function(pal){
      if(pal.broken) return;
      if(onlyStanding!==undefined && pal.standing!==onlyStanding && !(!pal.standing&&onlyStanding===true)) {}
      if(onlyStanding && !pal.standing && !pal.broken && dist2(x,z,pal.pos.x,pal.pos.z)<r) {
        // перепрыгнуть можно и лежащую
      }
      var d = dist2(x,z,pal.pos.x,pal.pos.z);
      if(d<r && d<bd){ bd=d; best=pal; }
    });
    return best;
  }
  function knockPallet(pal, who){
    pal.standing = false;
    pal.stunCD = 0;
    PSAudio.clang();
    // опрокидывание: лежит на земле
    pal.board.rotation.x = Math.PI/2;
    pal.group.children.forEach(function(ch){ ch.position.y = .12; });
    pal.obstIdx = G.obstacles.push({x:pal.pos.x, z:pal.pos.z, r:2.1}) - 1;
    // оглушение доктора
    var doc = G.doctor;
    if(doc.stunT<=0 && dist2(doc.x,doc.z,pal.pos.x,pal.pos.z) < 3.2){
      doc.stunT = CFG.palletStun + (who && who.id==='tesla' ? 1.2 : 0);
      doc.carryTarget = null;
      if(doc.carrying){ dropCarried(doc); }
      if(who && who.id==='tesla') who.boostT = CHARS.tesla.boost;
      if(doc.isPlayer) flashRed();
    }
    toast('Паллета опрокинута!');
  }
  function vaultPallet(pal, who){
    if(pal.vaultCD>0) return;
    pal.vaultCD = .8;
    // перепрыгивание: телепорт-анимация
    var dx = who.x - pal.pos.x, dz = who.z - pal.pos.z;
    var d = Math.sqrt(dx*dx+dz*dz) || 1;
    who.vault = { t:0, sx:who.x, sz:who.z,
      ex: pal.pos.x + dx/d*2.4, ez: pal.pos.z + dz/d*2.4 };
  }
  function doG(){
    var p = G.player;
    if(G.mode==='doctor'){
      // ломать паллету
      var pal = G.pallets.find(function(pp){ return !pp.standing && !pp.broken && dist2(p.x,p.z,pp.pos.x,pp.pos.z)<2.4; });
      if(pal){ p.breakT = p.breakT||0; }
      return;
    }
    // Дарвин: самоподъём
    if(p.state==='downed' && p.id==='darwin' && !p.reviveUsed){
      p.reviving = true;
    }
  }
  function doTrain(){
    var p = G.player;
    if(G.gensDone < CFG.gensNeed) { toast('Сначала почините генераторы: ' + G.gensDone + '/' + CFG.gensNeed); return; }
    if(G.train.departed) return;
    var dl = dist2(p.x,p.z,G.lever.position.x,G.lever.position.z);
    if(dl > 3.5) { toast('Подойдите к рычагу на перроне'); return; }
    departTrain();
  }
  function departTrain(){
    G.train.departed = true; G.train.depT = 0; G.train.ready = true;
    G.train.headLight.intensity = 2.2;
    PSAudio.departure();
    toast('Локомотив отправляется!');
  }

  /* ======== ВЗАИМОДЕЙСТВИЯ ======== */
  function updateInteract(dt){
    var p = G.player;
    var prompt = '', prog = -1;
    if(G.mode==='survivor'){
      if(p.state==='hooked'){
        prompt = 'SPACE — бороться!';
      } else if(p.state==='downed'){
        if(p.id==='darwin' && !p.reviveUsed) prompt = 'Удерживайте G — подняться самому';
        else prompt = 'Ждите помощи или ползите (WASD)';
      } else if(p.state==='carried'){
        prompt = 'SPACE — вырываться!';
      } else {
        // генератор
        var gen = nearestGen(p.x,p.z, 2.6, false);
        if(gen){
          if(G.gensDone>=CFG.gensNeed){ prompt='Все генераторы готовы! Бегите к поезду (рычаг на перроне)'; }
          else { prompt='Удерживайте R — починить генератор'; if(keys['KeyR']) prog = repairGen(gen, dt, p); }
        } else {
          var hook = nearestHook(p.x,p.z, 2.6);
          if(hook && hook.usedBy && hook.usedBy!==p){
            prompt='Удерживайте R — снять с крюка';
            if(keys['KeyR']){
              hook.rescueT = (hook.rescueT||0) + dt;
              prog = hook.rescueT/CFG.rescueTime;
              if(prog>=1) freeFromHook(hook);
            }
          } else {
            var palS = G.pallets.find(function(pp){ return !pp.broken && dist2(p.x,p.z,pp.pos.x,pp.pos.z)<2.0; });
            if(palS && palS.standing) prompt='SPACE — опрокинуть паллету / перепрыгнуть';
            else if(palS && !palS.standing) prompt='SPACE — перепрыгнуть паллету';
          }
        }
        // лечение союзника
        if(!prompt){
          var ally = G.survivors.find(function(s){ return s!==p && s.state==='downed' && dist2(p.x,p.z,s.x,s.z)<2.4; });
          if(ally){ prompt='Удерживайте F — поднять союзника';
            if(keys['KeyF']){ ally.healT += dt; prog = ally.healT/CFG.healTime;
              if(ally.healT>=CFG.healTime){ ally.state='ok'; ally.health=1; ally.healT=0; PSAudio.rescueSound(); toast(ally.name+' поднялся!'); } }
          }
        }
      }
    } else {
      // доктор
      if(p.stunT>0) prompt='Вы оглушены!';
      else if(p.carrying) prompt='Несите выжившего к крюку';
      else {
        var palD = G.pallets.find(function(pp){ return !pp.standing && !pp.broken && dist2(p.x,p.z,pp.pos.x,pp.pos.z)<2.4; });
        if(palD){ prompt='Удерживайте G — сломать паллету';
          p.breakT = (keys['KeyG']? (p.breakT||0)+dt : 0);
          prog = (p.breakT||0)/2;
          if((p.breakT||0)>=2){ breakPallet(palD); p.breakT=0; }
        } else {
          prompt='F — удар';
        }
      }
    }
    G.hud.prompt.textContent = prompt;
    if(prog>=0){
      G.hud.progressWrap.style.display='block';
      G.hud.progress.style.width = Math.min(100, prog*100)+'%';
    } else {
      G.hud.progressWrap.style.display='none';
    }
  }

  function nearestGen(x,z,r,needUndoneOnly){
    var best=null, bd=1e9;
    G.gens.forEach(function(gn){
      var d = dist2(x,z,gn.pos.x,gn.pos.z);
      if(d<r && d<bd && !gn.done){ bd=d; best=gn; }
    });
    return best;
  }
  function repairGen(gen, dt, who){
    var mult = (who && CHARS[who.id] && CHARS[who.id].repairMult) || 1;
    gen.progress += dt * (100/CFG.genTime) * mult;
    gen.sparkT -= dt;
    if(gen.sparkT<=0){ PSAudio.spark(); gen.sparkT = R(.25,.6); }
    if(gen.progress>=100){
      gen.done = true; G.gensDone++;
      gen.bulbM.emissive.setHex(0xffb84a); gen.bulbM.emissiveIntensity = 2;
      gen.light.intensity = 1.4;
      PSAudio.genDone();
      toast('Генератор починен! ' + G.gensDone + '/' + CFG.gensNeed);
      if(G.gensDone>=CFG.gensNeed){
        PSAudio.whistle();
        toast('Поезд готов! Дёргайте рычаг на перроне');
      }
    }
    return gen.progress/100;
  }
  function nearestHook(x,z,r){
    var best=null, bd=1e9;
    G.hooks.forEach(function(h){
      var d = dist2(x,z,h.pos.x,h.pos.z);
      if(d<r && d<bd){ bd=d; best=h; }
    });
    return best;
  }
  function freeFromHook(hook){
    var s = hook.usedBy;
    hook.usedBy = null; hook.rescueT = 0;
    if(s){ s.state='ok'; s.health=1; s.hookRef=null; PSAudio.rescueSound(); toast((s.isPlayer?'Вы':s.name)+' спасены!'); }
  }
  function breakPallet(pal){
    pal.broken = true;
    if(pal.obstIdx>=0){ G.obstacles.splice(pal.obstIdx,1); pal.obstIdx=-1; }
    PSAudio.clang();
    // обломки
    pal.group.visible = false;
    for(var i=0;i<5;i++){
      var shard = new T.Mesh(new T.BoxGeometry(R(.3,.6),.08,R(.15,.3)), pal.board.material);
      shard.position.set(pal.pos.x+R(-1,1), .1, pal.pos.z+R(-1,1));
      shard.rotation.set(R(0,3),R(0,3),R(0,3));
      scene.add(shard);
      G.debris.push({ m:shard, t:R(2,4) });
    }
    toast('Паллета сломана');
  }
  function dropCarried(doc){
    var s = doc.carrying;
    doc.carrying = null;
    if(s){ s.state='downed'; s.mesh.rotation.set(0,s.yaw,0); }
  }

  /* ======== УДАР ДОКТОРА ======== */
  function doctorAttack(doc){
    if(doc.atkCD>0 || doc.stunT>0 || doc.carrying) return;
    doc.atkT = .8; doc.atkCD = CFG.attackCD;
    doc.atkHitDone = false;
  }
  function attackTick(dt, doc){
    if(doc.atkT>0){
      doc.atkT -= dt;
      var phase = 1 - Math.max(0,doc.atkT)/.8;
      if(!doc.atkHitDone && phase>=.42){
        doc.atkHitDone = true;
        G.survivors.forEach(function(s){
          if(s.state!=='ok') return;
          if(dist2(s.x,s.z,doc.x,doc.z) < CFG.attackRange){
            s.health--;
            PSAudio.hitSound();
            if(s.isPlayer) flashRed();
            PSAudio.scream();
            if(s.health<=0){
              downSurvivor(s);
              if(!doc.isPlayer){ doc.ai = doc.ai||{}; doc.ai.carry = s; } // ИИ-доктор поднимет
              if(doc.isPlayer){ pickUp(doc, s); toast('Выживший у вас на плече — несите к крюку'); }
            }
          }
        });
      }
    }
    doc.atkCD = Math.max(0, doc.atkCD - dt);
  }
  function downSurvivor(s){
    s.state='downed'; s.bleed=CFG.bleedTime; s.healT=0;
    PSAudio.scream();
    toast((s.isPlayer?'Вы':s.name)+' ранен и лежит!');
  }
  function pickUp(doc, s){
    if(doc.carrying || s.state!=='downed') return;
    doc.carrying = s; s.state='carried';
  }

  /* ======== КРЮКИ ======== */
  function hookSurvivor(s, doc){
    var hook = null, bd=1e9;
    G.hooks.forEach(function(h){
      if(h.usedBy) return;
      var d = dist2(doc.x,doc.z,h.pos.x,h.pos.z);
      if(d<bd){ bd=d; hook=h; }
    });
    if(!hook){ // все заняты — сброс на землю
      s.state='downed'; doc.carrying=null; return;
    }
    hook.usedBy = s; s.state='hooked'; s.hookRef = hook;
    s.hookTimer = CFG.hookTime; s.struggle=false; s.struggleStreak=0;
    doc.carrying = null;
    PSAudio.hookSound();
    toast((s.isPlayer?'Вы':s.name)+' на крюке!');
  }

  /* ======== ИИ ======== */
  function makeAI(kind){
    return { kind:kind, state:'idle', target:null, thinkT:0, gen:null, fleeT:0, dirX:0, dirZ:0, wanderT:0 };
  }

  function updateBotSurvivor(s, dt){
    var ai = s.ai; if(!ai) return;
    var doc = G.doctor;
    var D = DIFF[G.difficulty];
    var dd = dist2(s.x,s.z,doc.x,doc.z);

    if(s.state==='downed'){
      // ползёт прочь
      moveSurvivor(s, awayDir(s.x,s.z,doc.x,doc.z), 1.0, dt);
      s.bleed -= dt*(s.isPlayer?0:1);
      if(s.bleed<=0) killSurvivor(s);
      return;
    }
    if(s.state==='hooked'){
      s.hookTimer -= dt * (s.isPlayer && s.struggle ? .6 : (s.isPlayer?1.6:1));
      s.struggle=false;
      if(s.hookTimer<=0) killSurvivor(s);
      return;
    }
    if(s.state!=='ok') return;

    // паника от доктора
    var danger = dd < D.vision;
    if(danger){
      ai.fleeT = 1.2;
    }
    if(ai.fleeT>0){
      ai.fleeT -= dt;
      // искать паллету
      var pal = null, bd=1e9;
      G.pallets.forEach(function(pp){
        if(!pp.standing || pp.broken) return;
        var d = dist2(s.x,s.z,pp.pos.x,pp.pos.z);
        if(d<16 && d<bd){ bd=d; pal=pp; }
      });
      if(pal && dd<6 && dist2(s.x,s.z,pal.pos.x,pal.pos.z)<1.6 && Math.random()<D.skill){
        knockPallet(pal, s);
        ai.fleeT = .6;
        return;
      }
      if(pal && dd<4.5 && dist2(s.x,s.z,pal.pos.x,pal.pos.z)<1.8){
        vaultPallet(pal, s); return;
      }
      var away = awayDir(s.x,s.z,doc.x,doc.z);
      moveSurvivor(s, steer(away, s.x, s.z), CFG.survRun*D.speed, dt);
      s.speedNow = CFG.survRun*D.speed;
      return;
    }

    // 5 генераторов — к поезду
    if(G.gensDone>=CFG.gensNeed){
      if(G.train.ready && !G.train.departed){
        var dl = dist2(s.x,s.z,G.lever.position.x,G.lever.position.z);
        if(dl<3){ departTrain(); return; }
        moveSurvivor(s, steer(dirTo(s.x,s.z,G.lever.position.x,G.lever.position.z), s.x,s.z), CFG.survRun*D.speed, dt);
        s.speedNow = CFG.survRun*D.speed;
        return;
      }
      if(G.train.departed){
        var dt2 = dist2(s.x,s.z,G.train.group.position.x, G.train.group.position.z);
        if(dt2<6){ escapeSurvivor(s); return; }
        moveSurvivor(s, steer(dirTo(s.x,s.z,G.train.group.position.x,G.train.group.position.z), s.x,s.z), CFG.survRun*D.speed, dt);
        s.speedNow = CFG.survRun*D.speed;
        return;
      }
    }

    // спасение с крюка
    var hooked = G.survivors.find(function(o){ return o.state==='hooked'; });
    if(hooked && dd>14){
      var hd = dist2(s.x,s.z,hooked.hookRef.pos.x,hooked.hookRef.pos.z);
      if(hd<2.2){
        hooked.hookRef.rescueT = (hooked.hookRef.rescueT||0) + dt*D.repair;
        if(hooked.hookRef.rescueT>=CFG.rescueTime) freeFromHook(hooked.hookRef);
        s.speedNow = 0;
        return;
      }
      moveSurvivor(s, steer(dirTo(s.x,s.z,hooked.hookRef.pos.x,hooked.hookRef.pos.z), s.x,s.z), CFG.survRun*D.speed, dt);
      s.speedNow = CFG.survRun*D.speed;
      return;
    }

    // починка
    if(!ai.gen || ai.gen.done){
      ai.gen = pickGen(ai);
      ai.thinkT = R(1,2);
    }
    if(ai.gen){
      var gd = dist2(s.x,s.z,ai.gen.pos.x,ai.gen.pos.z);
      if(gd>2.2){
        moveSurvivor(s, steer(dirTo(s.x,s.z,ai.gen.pos.x,ai.gen.pos.z), s.x,s.z), CFG.survWalk*D.speed, dt);
        s.speedNow = CFG.survWalk*D.speed;
      } else {
        repairGen(ai.gen, dt*D.repair, null);
        s.speedNow = 0;
      }
    }
  }

  function pickGen(ai){
    var best=null, bd=1e9;
    G.gens.forEach(function(gn){
      if(gn.done) return;
      var d = dist2(ai.me.x,ai.me.z,gn.pos.x,gn.pos.z) + R(0,10);
      if(d<bd){ bd=d; best=gn; }
    });
    return best;
  }

  function updateBotDoctor(doc, dt){
    var ai = doc.ai, D = DIFF[G.difficulty];
    if(doc.stunT>0) return;
    if(doc.carrying){
      var s = doc.carrying;
      var hook = nearestFreeHook(doc.x,doc.z);
      if(!hook){ dropCarried(doc); return; }
      if(dist2(doc.x,doc.z,hook.pos.x,hook.pos.z)<2.0){
        hookSurvivor(s, doc);
        ai.carry = null;
        return;
      }
      moveDoctor(doc, steer(dirTo(doc.x,doc.z,hook.pos.x,hook.pos.z), doc.x,doc.z), CFG.docCarry, dt);
      return;
    }
    // атака
    var target=null, bd=1e9;
    G.survivors.forEach(function(s){
      if(s.state!=='ok') return;
      var d = dist2(s.x,s.z,doc.x,doc.z);
      if(d<D.vision && d<bd){ bd=d; target=s; }
    });
    if(target){
      if(bd<CFG.attackRange-0.2){ doctorAttack(doc); }
      moveDoctor(doc, steer(dirTo(doc.x,doc.z,target.x,target.z), doc.x,doc.z), CFG.docSpeed*D.speed, dt);
      return;
    }
    // патруль генераторов
    if(!ai.patrol || Math.random()<.005){
      var undone = G.gens.filter(function(g){ return !g.done; });
      if(undone.length){
        ai.patrol = undone[(Math.random()*undone.length)|0];
      } else if(G.gensDone>=CFG.gensNeed){
        ai.patrol = { pos:{x:G.lever.position.x, z:G.lever.position.z} };
      }
    }
    if(ai.patrol){
      var pd = dist2(doc.x,doc.z,ai.patrol.pos.x,ai.patrol.pos.z);
      if(pd>4){
        moveDoctor(doc, steer(dirTo(doc.x,doc.z,ai.patrol.pos.x,ai.patrol.pos.z), doc.x,doc.z), CFG.docSpeed*D.speed, dt);
      } else {
        doc.moving=false;
      }
    }
  }
  function nearestFreeHook(x,z){
    var best=null,bd=1e9;
    G.hooks.forEach(function(h){ if(h.usedBy) return;
      var d=dist2(x,z,h.pos.x,h.pos.z); if(d<bd){bd=d;best=h;} });
    return best;
  }

  function dirTo(ax,az,bx,bz){
    var dx=bx-ax, dz=bz-az, d=Math.sqrt(dx*dx+dz*dz)||1;
    return {x:dx/d, z:dz/d};
  }
  function awayDir(ax,az,bx,bz){
    var v = dirTo(bx,bz,ax,az);
    return {x:v.x, z:v.z};
  }
  // объезд препятствий
  function steer(dir, x, z){
    var fx = dir.x, fz = dir.z;
    G.obstacles.forEach(function(o){
      if(o.train) return;
      var dx = x-o.x, dz = z-o.z;
      var d = Math.sqrt(dx*dx+dz*dz)||1;
      if(d < o.r+1.6 && d > .01){
        var push = (o.r+1.6-d)/(o.r+1.6);
        fx += dx/d*push*1.6; fz += dz/d*push*1.6;
      }
    });
    var l = Math.sqrt(fx*fx+fz*fz)||1;
    return {x:fx/l, z:fz/l};
  }

  /* ======== ДВИЖЕНИЕ ======== */
  function collide(o, ox, oz){
    G.obstacles.forEach(function(ob){
      var dx = o.x-ob.x, dz = o.z-ob.z;
      var d = Math.sqrt(dx*dx+dz*dz)||1;
      var min = ob.r + .35;
      if(d < min){ o.x = ob.x + dx/d*min; o.z = ob.z + dz/d*min; }
    });
    o.x = clamp(o.x, -CFG.bound, CFG.bound);
    o.z = clamp(o.z, -CFG.bound, CFG.bound);
  }
  function moveSurvivor(s, dir, speed, dt){
    if(s.state!=='ok' && s.state!=='downed') return;
    var sp = s.state==='downed' ? 1.0 : speed;
    s.x += dir.x*sp*dt; s.z += dir.z*sp*dt;
    collide(s);
    s.yaw = lerpAngle(s.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt*10));
    s.moving = true; s.speedNow = sp;
  }
  function moveDoctor(d, dir, speed, dt){
    d.x += dir.x*speed*dt; d.z += dir.z*speed*dt;
    collide(d);
    d.yaw = lerpAngle(d.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt*9));
    d.moving = true;
  }

  function escapeSurvivor(s){
    if(s.escaped) return;
    s.state='escaped'; s.escaped=true;
    s.mesh.visible=false;
    PSAudio.rescueSound();
    G.escaped++;
    toast((s.isPlayer?'Вы':s.name)+' уехали на поезде!');
    checkEnd();
  }
  function killSurvivor(s){
    s.state='dead'; s.mesh.visible=false;
    if(s.hookRef) s.hookRef.usedBy=null;
    toast((s.isPlayer?'Вы':s.name)+' жертвы Чумного доктора...');
    checkEnd();
  }

  /* ======== КАМЕРА И ИГРОК ======== */
  function updatePlayer(dt){
    var p = G.player;
    if(G.mode==='survivor'){
      if(p.state==='escaped'||p.state==='dead'){ p.moving=false; return; }
      if(p.state==='hooked'){
        p.hookTimer -= dt * (p.struggle? .55 : 1.4);
        p.struggle = false;
        if(p.hookTimer<=0){ killSurvivor(p); }
        return;
      }
      if(p.state==='downed'){
        if(keys['KeyG'] && p.reviving && p.id==='darwin' && !p.reviveUsed){
          p.reviveT = (p.reviveT||0)+dt;
          G.hud.progressWrap.style.display='block';
          G.hud.progress.style.width = Math.min(100,(p.reviveT/CFG.healTime)*100)+'%';
          if(p.reviveT>=CFG.healTime){
            p.state='ok'; p.health=1; p.reviveUsed=true; p.reviveT=0;
            toast('Дарвин поднялся сам!');
          }
        } else { p.reviveT=0; }
        var cd = keys['ShiftLeft']||keys['ShiftRight'];
        var inp = inputDir();
        if((inp.x||inp.z) && keys['ControlLeft']===undefined){}
        if(inp.x||inp.z){ moveSurvivor(p, inp, 1.0, dt); } else p.moving=false;
        p.bleed -= dt*.5;
        if(p.bleed<=0) killSurvivor(p);
        return;
      }
      if(p.state==='carried') return;
    }

    var doc = G.doctor;
    var speed;
    if(G.mode==='survivor'){
      var wantRun = (keys['ShiftLeft']||keys['ShiftRight']) && p.stamina>1 && !p.crouch;
      if(p.crouch) speed = CFG.survCrouch;
      else if(wantRun){ speed = CFG.survRun; p.stamina = Math.max(0, p.stamina - dt*15); }
      else { speed = CFG.survWalk; p.stamina = Math.min(100, p.stamina + dt*10); }
      if(p.boostT>0){ speed *= 1.4; p.boostT-=dt; }
      if(doc.carrying===p){ return; }
    } else {
      speed = p.carrying? CFG.docCarry : CFG.docSpeed;
    }
    var inp2 = inputDir();
    if(inp2.x || inp2.z){
      moveSurvivorP(p, inp2, speed, dt);
    } else {
      p.moving=false;
    }
    if(G.mode==='doctor'){
      if(keys['KeyF']) doctorAttack(p);
    }
  }
  function moveSurvivorP(p, dir, speed, dt){
    p.x += dir.x*speed*dt; p.z += dir.z*speed*dt;
    collide(p);
    p.yaw = lerpAngle(p.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt*12));
    p.moving = true;
  }
  function inputDir(){
    var f = 0, r = 0;
    if(keys['KeyW']) f+=1; if(keys['KeyS']) f-=1;
    if(keys['KeyD']) r+=1; if(keys['KeyA']) r-=1;
    if(!f && !r) return {x:0,z:0};
    var sy = Math.sin(G.camYaw), cy = Math.cos(G.camYaw);
    var x = sy*f + cy*r, z = cy*f - sy*r;
    var l = Math.sqrt(x*x+z*z)||1;
    return {x:x/l, z:z/l};
  }

  function updateCamera(dt){
    var p = G.player;
    var focusY = 1.6;
    if(p.state==='hooked') focusY = 2.6;
    if(p.state==='downed') focusY = .6;
    var dist = 4.4;
    var cx = p.x - Math.sin(G.camYaw)*Math.cos(G.camPitch)*dist;
    var cz = p.z - Math.cos(G.camYaw)*Math.cos(G.camPitch)*dist;
    var cy = focusY + Math.sin(G.camPitch)*dist;
    cy = Math.max(.5, cy);
    camera.position.lerp(new T.Vector3(cx,cy,cz), Math.min(1, dt*10));
    camera.lookAt(p.x, focusY, p.z);
    p.mesh.position.set(p.x, p.mesh.position.y, p.z);
    p.mesh.rotation.y = p.yaw;
  }

  /* ======== АНИМАЦИИ ======== */
  function animateChar(c, dt){
    c.animT += dt * (c.speedNow>4? 1.35 : 1);
    var parts = c.parts, mode;
    if(c.isPlayer===undefined) c.isPlayer=false;
    if(c.state==='hooked') mode='hooked';
    else if(c.state==='downed') mode='downed';
    else if(c.state==='carried') mode='carried';
    else if(c.atkT>0) mode='attack';
    else if(c.stunT>0) mode='stun';
    else if(c.repairing) mode='repair';
    else if(c.moving) mode = c.speedNow>4.2? 'run':'walk';
    else mode='idle';
    if(c.docKind){ // доктор
      if(c.atkT>0){ PSModels.pose(parts,'attack',c.animT,1-Math.max(0,c.atkT)/.8); c.mesh.rotation.y=c.yaw; c.mesh.position.set(c.x,c.mesh.position.y,c.z); return; }
      if(c.stunT>0){ PSModels.pose(parts,'stun',c.animT); }
      else if(c.carrying) { PSModels.pose(parts,'carried',c.animT); }
      else if(c.moving) { PSModels.pose(parts,'walk',c.animT); }
      else { PSModels.pose(parts,'idle',c.animT); }
    } else {
      var phase = c.atkT>0? 1-Math.max(0,c.atkT)/.8 : 0;
      PSModels.pose(parts, mode, c.animT, phase);
    }
    c.mesh.rotation.y = c.yaw;
    c.mesh.position.set(c.x, c.mesh.position.y, c.z);
  }

  /* ======== ИГРОВОЙ ЦИКЛ ======== */
  function loop(){
    if(!running) return;
    rafId = requestAnimationFrame(loop);
    var dt = Math.min(.05, clock.getDelta());
    if(G.paused || G.over){ renderer.render(scene,camera); return; }
    G.time += dt;

    updatePlayer(dt);
    attackTick(dt, G.doctor);
    if(G.doctor.ai) updateBotDoctor(G.doctor, dt);
    G.survivors.forEach(function(s){
      if(s.isPlayer) return;
      s.repairing=false;
      updateBotSurvivor(s, dt);
      if(s.state==='ok' && s.ai && s.ai.gen && dist2(s.x,s.z,s.ai.gen.pos.x,s.ai.gen.pos.z)<2.4 && !s.ai.gen.done && s.ai.fleeT<=0 && G.gensDone<CFG.gensNeed) s.repairing=true;
      if(s.speedNow<0.5) s.repairing = s.repairing && dist2(s.x,s.z, (s.ai&&s.ai.gen? s.ai.gen.pos.x:9999), (s.ai&&s.ai.gen? s.ai.gen.pos.z:9999))<3;
    });

    // перенос по паллете
    G.pallets.forEach(function(pal){ pal.vaultCD = Math.max(0,pal.vaultCD-dt); });
    G.survivors.forEach(function(s){
      if(s.vault){
        s.vault.t += dt/.55;
        var t = Math.min(1, s.vault.t);
        s.x = lerp(s.vault.sx, s.vault.ex, t);
        s.z = lerp(s.vault.sz, s.vault.ez, t);
        s.mesh.position.y = Math.sin(t*Math.PI)*1.1;
        collide(s);
        if(t>=1){ s.vault=null; s.mesh.position.y=0; }
      }
    });

    // Позиции/анимации персонажей
    var doc = G.doctor;
    doc.moving = false;
    G.survivors.forEach(function(s){ if(s.state!=='carried' && !s.vault) animateChar(s, dt); else if(s.vault) animateChar(s,dt); });
    if(doc.carrying){
      var cs = doc.carrying;
      cs.x = doc.x - Math.sin(doc.yaw)*.45;
      cs.z = doc.z - Math.cos(doc.yaw)*.45;
      cs.yaw = doc.yaw;
      cs.mesh.rotation.set(0, doc.yaw + Math.PI, Math.PI/2*.9);
      cs.mesh.position.set(cs.x, 1.5, cs.z);
      cs.animT += dt;
      PSModels.pose(cs.parts,'carried',cs.animT);
    }
    if(doc.stunT>0){ doc.stunT-=dt; if(doc.stunT<=0 && !doc.isPlayer){} }
    animateChar(doc, dt);

    // крюки: позиция на крюке
    G.hooks.forEach(function(h){
      if(h.usedBy){
        var s = h.usedBy;
        s.mesh.position.set(h.pos.x, 1.35, h.pos.z);
        s.mesh.rotation.set(0, h.group.rotation.y+Math.PI, .15);
        s.animT += dt;
        PSModels.pose(s.parts,'hooked',s.animT);
      }
    });

    // поезд
    if(G.train.ready){
      if(G.train.departed){
        G.train.depT += dt;
        G.train.group.position.z += dt*Math.min(14, G.train.depT*4);
        G.obstacles.forEach(function(o){ if(o.train) o.z = G.train.group.position.z; });
        if(G.train.depT>1 && G.train.depT<1.05) PSAudio.whistle();
        // посадка
        G.survivors.forEach(function(s){
          if(s.state==='ok' && !s.escaped && dist2(s.x,s.z,G.train.group.position.x,G.train.group.position.z)<5.5){
            escapeSurvivor(s);
          }
        });
        if(G.train.group.position.z > 75 && !G.train.gone){
          G.train.gone = true;
          checkEnd(true);
        }
      }
    }

    // индикаторы: генераторы в темноте мигают искрами
    G.gens.forEach(function(gn){
      if(gn.done) return;
      // подсветка мигает у недоделанных
      gn.sparkT -= dt;
      if(gn.sparkT<=0){
        gn.sparkT = R(.8,2.4);
        gn.light.intensity = R(.2,.7);
        gn.bulbM.emissive.setHex(0xff9a2a); gn.bulbM.emissiveIntensity = R(.2,.8);
      } else {
        gn.light.intensity = Math.max(0, gn.light.intensity - dt*.8);
        gn.bulbM.emissiveIntensity = Math.max(0, gn.bulbM.emissiveIntensity - dt*.8);
      }
    });

    // костры и лампы мерцают
    G.lamps.forEach(function(l){
      l.light.intensity = l.base * (0.82 + Math.sin(G.time*7 + l.light.position.x)*0.1 + Math.random()*.12);
    });
    G.flames.forEach(function(f){
      f.scale.y = .9 + Math.sin(G.time*11)*.18;
      f.rotation.y += dt*2;
    });
    G.fires.forEach(function(f){ f.intensity = 1.0 + Math.sin(G.time*13)*.15 + Math.random()*.15; });
    G.fogSprites.forEach(function(fs){ fs.position.x += fs.userData.drift*dt; if(fs.position.x>60) fs.position.x=-60; });
    G.debris.forEach(function(d){ d.t -= dt; d.m.position.y = Math.max(0, d.m.position.y - dt*.15); if(d.t<=0){ scene.remove(d.m); } });
    G.debris = G.debris.filter(function(d){ return d.t>0; });

    // камера
    updateCamera(dt);

    // аура доктора (Ньютон / режим доктора)
    updateAuras(dt);

    // звук
    updateAudio(dt);

    // HUD
    updateHUD();

    updateInteract(dt);

    renderer.render(scene, camera);
  }

  function updateAuras(dt){
    G.auraSprites.forEach(function(a){ a.visible=false; });
    var show = false;
    if(G.mode==='doctor') show = true;
    else if(G.mode==='survivor' && G.player.id==='newton'){
      if(dist2(G.player.x,G.player.z,G.doctor.x,G.doctor.z) < CHARS.newton.aura) show = true;
    }
    if(!show) return;
    if(G.mode==='doctor'){
      G.survivors.forEach(function(s,i){
        if(s.state==='dead'||s.state==='escaped') return;
        var a = G.auraSprites[i];
        a.visible = true;
        a.position.set(s.x, 2.4, s.z);
      });
    } else {
      var a2 = G.auraSprites[0];
      a2.visible = true;
      a2.position.set(G.doctor.x, 2.6, G.doctor.z);
    }
  }

  function updateAudio(dt){
    var danger = 0;
    if(G.mode==='survivor'){
      var d = dist2(G.player.x,G.player.z,G.doctor.x,G.doctor.z);
      danger = clamp(1 - d/26, 0, 1);
      if(danger>.25 && G.doctor.ai){ danger = Math.min(1, danger + .15); }
    }
    PSAudio.updateHeart(danger, dt);
    G.hud.danger.style.opacity = (danger*.55).toFixed(2);
  }

  function updateHUD(){
    G.hud.gens.textContent = 'Генераторы: ' + G.gensDone + '/' + CFG.gensNeed;
    var mm = Math.floor(G.time/60), ss = Math.floor(G.time%60);
    G.hud.timer.textContent = (mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss;
    var hookedN = G.survivors.filter(function(s){ return s.state==='hooked'; }).length;
    var deadN = G.survivors.filter(function(s){ return s.state==='dead'; }).length;
    G.hud.hooks.textContent = 'Крюки: ' + hookedN + ' | Жертвы: ' + deadN;
    if(G.mode==='survivor' && G.player.stamina!==undefined){
      G.hud.stam.style.width = G.player.stamina+'%';
    }
    // живые боты-союзники имена?
  }

  /* ======== ИНТЕРФЕЙС-ХЕЛПЕРЫ ======== */
  var toastT = 0;
  function toast(msg){
    var el = document.getElementById('toast');
    if(!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ el.classList.remove('show'); }, 2600);
  }
  function flashRed(){
    var el = document.getElementById('redflash');
    if(!el) return;
    el.style.opacity = .55;
    setTimeout(function(){ el.style.opacity = 0; }, 260);
  }

  function setPause(v){
    G.paused = v;
    document.getElementById('scr-pause').classList.toggle('hidden', !v);
    if(v && document.pointerLockElement) document.exitPointerLock();
  }

  function checkEnd(trainGone){
    if(G.over) return;
    var alive = G.survivors.filter(function(s){ return s.state!=='dead' && s.state!=='escaped'; }).length;
    var escapedN = G.escaped;
    if(G.mode==='survivor'){
      if(G.player.state==='escaped'){ endGame(true, 'Вы уехали на локомотиве!'); return; }
      if(G.player.state==='dead'){ endGame(false, 'Вы стали жертвой Чумного доктора.'); return; }
      if(trainGone && !G.player.escaped){ endGame(false, 'Поезд ушёл без вас. Станция снова замолчала...'); return; }
    } else {
      if(escapedN>0 && trainGone){ endGame(false, 'Кто-то из выживших уехал. Охота сорвана.'); return; }
      if(alive===0){ endGame(true, 'Никто не ушёл. Станция принадлежит вам.'); return; }
    }
  }

  function endGame(win, text){
    G.over = true; G.running = false;
    if(document.pointerLockElement) document.exitPointerLock();
    if(win) PSAudio.win(); else PSAudio.lose();
    var mm = Math.floor(G.time/60), ss = Math.floor(G.time%60);
    document.getElementById('res-title').textContent = win? 'ПОБЕГ УДАЛСЯ' : 'ИГРА ОКОНЧЕНА';
    document.getElementById('res-text').textContent = text;
    document.getElementById('res-stats').textContent =
      'Генераторов починено: ' + G.gensDone + '/' + CFG.gensNeed +
      ' · Время: ' + (mm<10?'0':'')+mm+':'+(ss<10?'0':'')+ss +
      ' · Уехали: ' + G.escaped + ' из ' + G.survivors.length;
    window.PSMenu.showResult();
  }

  /* ======== СТАРТ/СБРОС ======== */
  function disposeScene(){
    if(!scene) return;
    scene.traverse(function(o){
      if(o.geometry) o.geometry.dispose();
      if(o.material){ (Array.isArray(o.material)? o.material:[o.material]).forEach(function(m){ if(m.map) m.map.dispose(); m.dispose(); }); }
    });
    scene = null;
  }

  function start(cfg){
    if(typeof T === 'undefined'){
      throw new Error('THREE_NOT_READY');
    }
    if(!renderer){
      renderer = new T.WebGLRenderer({ antialias:true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      renderer.setSize(innerWidth, innerHeight);
      renderer.domElement.id = 'game-canvas';
      document.getElementById('game-root').appendChild(renderer.domElement);
    }
    if(scene) disposeScene();
    if(rafId) cancelAnimationFrame(rafId);

    G = {
      mode: cfg.mode, difficulty: cfg.difficulty||'normal',
      camYaw: Math.PI, camPitch: .18,
      gensDone: 0, time: 0, escaped: 0,
      gens: [], hooks: [], pallets: [], obstacles: [], obstaclesBase: [],
      survivors: [], fogSprites: [], lamps: [], fires: [], flames: [], debris: [], auraSprites: [],
      player: null, doctor: null, paused: false, over: false,
      hud: {
        gens: document.getElementById('hud-gens'),
        timer: document.getElementById('hud-timer'),
        hooks: document.getElementById('hud-hooks'),
        prompt: document.getElementById('hud-prompt'),
        progressWrap: document.getElementById('hud-progress-wrap'),
        progress: document.getElementById('hud-progress'),
        stam: document.getElementById('hud-stam'),
        danger: document.getElementById('danger-vignette')
      }
    };
    clock = new T.Clock();

    buildScene();

    // ауры
    for(var a=0;a<4;a++){
      var spr = new T.Sprite(new T.SpriteMaterial({ color:'#ff3a2a', transparent:true, opacity:.4, depthTest:false, blending:T.AdditiveBlending }));
      spr.scale.set(1.1,1.1,1); spr.visible=false;
      scene.add(spr); G.auraSprites.push(spr);
    }

    // расстановка персонажей
    var doctor = makeDoctor(cfg.mode==='doctor');
    if(cfg.mode==='doctor'){ doctor.isPlayer = true; }
    else { doctor.ai = makeAI('doctor'); }
    G.doctor = doctor;

    if(cfg.mode==='survivor'){
      var me = makeSurvivor(cfg.character, true, -1);
      me.x = R(-6,6); me.z = R(30,40);
      G.player = me; G.survivors.push(me);
      var others = BOT_NAMES.filter(function(n){ return n!==cfg.character; });
      for(var b=0; b<cfg.bots; b++){
        var bot = makeSurvivor(others[b%others.length], false, b);
        bot.x = me.x + R(-8,8); bot.z = me.z + R(-8,8);
        bot.ai = makeAI('surv'); bot.ai.me = bot;
        G.survivors.push(bot);
      }
    } else {
      var dme = doctor;
      G.player = dme;
      for(var b2=0; b2<cfg.bots; b2++){
        var bot2 = makeSurvivor(BOT_NAMES[b2%BOT_NAMES.length], false, b2);
        bot2.x = R(-30,30); bot2.z = R(-40,40);
        bot2.ai = makeAI('surv'); bot2.ai.me = bot2;
        G.survivors.push(bot2);
      }
    }

    bindInput();
    running = true;
    G.paused = false;
    clock.start();
    loop();
    toast(G.mode==='survivor' ? 'Почините 5 генераторов и уезжайте на локомотиве!' : 'Никто не должен уехать. Охота началась!');
    renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
  }

  function stop(){
    running = false;
    if(rafId) cancelAnimationFrame(rafId);
    if(document.pointerLockElement) document.exitPointerLock();
  }

  return {
    start: start,
    stop: stop,
    isRunning: function(){ return running; },
    setPause: setPause
  };
})();
