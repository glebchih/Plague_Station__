// Мир: станция, постройки, генераторы, крюки, паллеты, деревья, поезд.
function buildWorld(scene){
  const W = { colliders:[], generators:[], hooks:[], pallets:[], trees:[], lamps:[] };

  // Земля и туман
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(260,260),
    new THREE.MeshLambertMaterial({ map:TEXS.ground })
  );
  ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
  scene.fog = new THREE.FogExp2(0x0a0d0c, 0.028);
  scene.background = new THREE.Color(0x0a0d0c);

  // Луна
  const moon = new THREE.DirectionalLight(0x8aa0b8, 0.35);
  moon.position.set(-40,60,-30); scene.add(moon);
  scene.add(new THREE.AmbientLight(0x30382f, 0.9));
  const hemi = new THREE.HemisphereLight(0x2a3430, 0x0c0a08, 0.5); scene.add(hemi);

  function addBox(x,y,z,w,h,d,tex,solid){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      new THREE.MeshLambertMaterial({ map:tex }));
    m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    if(solid!==false) W.colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
    return m;
  }
  // Дом со скатной крышей
  function house(x,z,w,d,h,ry){
    const grp = new THREE.Group(); grp.position.set(x,0,z); grp.rotation.y = ry||0;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      new THREE.MeshLambertMaterial({ map:TEXS.brick }));
    walls.position.y = h/2; walls.castShadow = true; grp.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*0.78, 2.2, 4),
      new THREE.MeshLambertMaterial({ map:TEXS.roof }));
    roof.position.y = h+1.1; roof.rotation.y = Math.PI/4; roof.castShadow = true; grp.add(roof);
    scene.add(grp);
    W.colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
    return grp;
  }
  // Дерево
  function tree(x,z){
    const h = 5+Math.random()*4;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.4,h,7),
      new THREE.MeshLambertMaterial({ map:TEXS.bark }));
    tr.position.set(x,h/2,z); tr.castShadow = true; scene.add(tr);
    for(let i=0;i<3;i++){
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.09,2.2,5),
        new THREE.MeshLambertMaterial({ map:TEXS.bark }));
      br.position.set(x+(Math.random()-0.5)*1.4, h*0.55+i*0.9, z+(Math.random()-0.5)*1.4);
      br.rotation.z = (Math.random()-0.5)*1.4; br.rotation.x = (Math.random()-0.5)*1.4;
      scene.add(br);
    }
    W.colliders.push({minX:x-0.45,maxX:x+0.45,minZ:z-0.45,maxZ:z+0.45});
    W.trees.push({x,z});
  }
  // Фонарь с тёплой лампочкой
  function lamp(x,z){
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,3.4,6), mat(0x1c1c1a));
    p.position.set(x,1.7,z); scene.add(p);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14,8,8),
      new THREE.MeshBasicMaterial({color:0xd8b060}));
    bulb.position.set(x,3.5,z); scene.add(bulb);
    const l = new THREE.PointLight(0xd8a850, 0.9, 16);
    l.position.set(x,3.4,z); scene.add(l);
    W.lamps.push(l);
    W.colliders.push({minX:x-0.15,maxX:x+0.15,minZ:z-0.15,maxZ:z+0.15});
  }

  // Забор по периметру
  const B = 58;
  for(let i=-B;i<=B;i+=4){
    addBox(i,1.1,-B,3.4,2.2,0.25,TEXS.wood,true);
    addBox(i,1.1, B,3.4,2.2,0.25,TEXS.wood,true);
    addBox(-B,1.1,i,0.25,2.2,3.4,TEXS.wood,true);
    addBox( B,1.1,i,0.25,2.2,3.4,TEXS.wood,true);
  }

  // Главный корпус станции
  addBox(0,2.2,0, 26,4.4,12, TEXS.brick, true);
  addBox(-9,1,0, 8,2,12, TEXS.brick, false); // прикрытие (визуально внутрь)
  house(-14,10, 8,7,4.5, 0.3);
  house(15,-9, 7,6,4.2, -0.2);
  house(-20,-18, 6,5,4, 0.1);
  house(22,16, 8,6,4.4, 0.5);
  house(2,26, 9,6,4.2, -0.35);
  house(-24,22, 6,6,4, 0.9);
  house(26,-26, 7,5,4.2, -0.6);
  house(-30,-8, 6,7,4.4, 0.15);

  // Водонапорная башня
  addBox(34,6,-34, 5,12,5, TEXS.metal, true);

  // Деревья
  const treePts = [[-38,-30],[-30,-40],[8,-34],[20,-38],[36,-14],[38,4],[-40,10],[-36,28],
                   [-10,40],[12,42],[30,36],[44,-4],[-46,-2],[-8,-44],[44,22],[-22,40],
                   [6,-22],[-12,-26],[24,6],[-18,-40],[40,-24],[-44,36]];
  treePts.forEach(p=>tree(p[0],p[1]));

  // Фонари вдоль путей
  lamp(-20,-50); lamp(0,-50); lamp(20,-50);

  // Дорожка к станции
  const path = new THREE.Mesh(new THREE.PlaneGeometry(10,80),
    new THREE.MeshLambertMaterial({ map:TEXS.cobble }));
  path.rotation.x = -Math.PI/2; path.position.set(0,0.02,-30); scene.add(path);

  // ---- Генераторы (7 штук) ----
  const genPts = [[-14,6],[15,-7],[22,15],[3,24],[-23,20],[-29,-7],[26,-24]];
  genPts.forEach(p=>{
    const grp = new THREE.Group(); grp.position.set(p[0],0,p[1]);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7,1.5,1.7),
      new THREE.MeshLambertMaterial({ map:TEXS.metal }));
    base.position.y = 0.75; base.castShadow = true; grp.add(base);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,1.9,10),
      new THREE.MeshLambertMaterial({ map:TEXS.metal }));
    cyl.rotation.z = Math.PI/2; cyl.position.y = 1.75; grp.add(cyl);
    const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,1.6,8),
      new THREE.MeshLambertMaterial({ map:TEXS.metal }));
    pipe1.position.set(-0.6,2.3,0.4); grp.add(pipe1);
    const pipe2 = pipe1.clone(); pipe2.position.set(0.6,2.2,-0.4); grp.add(pipe2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1,8,8),
      new THREE.MeshBasicMaterial({color:0x5a2020}));
    bulb.position.set(0,2.7,0); grp.add(bulb);
    const light = new THREE.PointLight(0x5a2020, 0.4, 7); light.position.set(0,2.7,0); grp.add(light);
    scene.add(grp);
    W.colliders.push({minX:p[0]-0.9,maxX:p[0]+0.9,minZ:p[1]-0.9,maxZ:p[1]+0.9});
    W.generators.push({ x:p[0], z:p[1], group:grp, bulb, light, progress:0, done:false, broken:false, workers:[] });
  });

  // ---- Крюки (12 штук) ----
  const hookPts = [[-8,-14],[10,-16],[-18,-2],[18,4],[-4,10],[12,14],[-26,8],[26,-8],
                   [-12,26],[16,28],[-34,-20],[32,10]];
  hookPts.forEach(p=>{
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.12,3.1,8), mat(0x4a3828));
    pole.position.set(p[0],1.55,p[1]); pole.castShadow = true; scene.add(pole);
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.42,0.06,8,14,Math.PI),
      new THREE.MeshLambertMaterial({color:0x7a7268}));
    arm.position.set(p[0],3.05,p[1]); arm.rotation.z = Math.PI; scene.add(arm);
    const ch = new THREE.Mesh(new THREE.TorusGeometry(0.3,0.05,8,14,Math.PI*1.4),
      new THREE.MeshLambertMaterial({color:0x8a8278}));
    ch.position.set(p[0],2.75,p[1]); ch.rotation.z = 0.5; scene.add(ch);
    W.colliders.push({minX:p[0]-0.3,maxX:p[0]+0.3,minZ:p[1]-0.3,maxZ:p[1]+0.3});
    W.hooks.push({ x:p[0], z:p[1], used:false, victim:null });
  });

  // ---- Паллеты ----
  const palPts = [[-6,-8],[8,-6],[-16,4],[14,8],[0,16],[-20,26],[20,24],[30,-14],[-30,-16],[24,-32],[-24,-30],[36,18]];
  palPts.forEach(p=>{
    const grp = new THREE.Group(); grp.position.set(p[0],0,p[1]);
    grp.rotation.y = Math.random()*Math.PI;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.4,0.16,1.3),
      new THREE.MeshLambertMaterial({ map:TEXS.wood }));
    board.position.y = 1.25; grp.add(board);
    for(let i=-1;i<=1;i++){
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16,1.2,1.2),
        new THREE.MeshLambertMaterial({ map:TEXS.wood }));
      post.position.set(i*1.0,0.6,0); grp.add(post);
    }
    scene.add(grp);
    W.pallets.push({ x:p[0], z:p[1], group:grp, board, state:'up' }); // up|down|broken
  });

  // ---- Поезд ----
  const train = new THREE.Group();
  const loco = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.2,3.4,9),
    new THREE.MeshLambertMaterial({ map:TEXS.metal }));
  body.position.y = 2.4; loco.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(3.0,2.6,3.4),
    new THREE.MeshLambertMaterial({ map:TEXS.metal }));
  cab.position.set(0,4.2,-2.6); loco.add(cab);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.6,2.2,10), mat(0x2a2a28));
  funnel.position.set(0,5.4,2.4); loco.add(funnel);
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.5,1.5,5.4,14),
    new THREE.MeshLambertMaterial({ map:TEXS.metal }));
  boiler.rotation.x = Math.PI/2; boiler.position.set(0,3.9,2.6); loco.add(boiler);
  for(let i=-1;i<=1;i+=2) for(let j=-3;j<=3;j+=2){
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.7,0.7,0.3,12), mat(0x1a1a18));
    wheel.rotation.z = Math.PI/2; wheel.position.set(i*1.7,0.7,j*2.2); loco.add(wheel);
  }
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.28,10,10),
    new THREE.MeshBasicMaterial({color:0x3a2a10}));
  headlamp.position.set(0,3.6,5.4); loco.add(headlamp);
  const lampLight = new THREE.PointLight(0xd8a050, 0, 20);
  lampLight.position.set(0,3.6,6); loco.add(lampLight);
  train.add(loco);
  for(let i=1;i<=2;i++){
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.0,3.0,8),
      new THREE.MeshLambertMaterial({ map:TEXS.wood }));
    car.position.set(0,2.2,-9*i-6); train.add(car);
    for(let j=-2;j<=2;j+=2) for(let s2=-1;s2<=1;s2+=2){
      const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6,0.6,0.26,12), mat(0x1a1a18));
      w2.rotation.z = Math.PI/2; w2.position.set(s2*1.6,0.6,-9*i-6+j*2.2); train.add(w2);
    }
  }
  train.position.set(0,0,-52); train.rotation.y = 0;
  scene.add(train);
  W.train = { group:train, headlamp, lampLight, x:0, z:-52, ready:false, boarded:false, whistle:false };
  // Рельсы
  for(let x=-46;x<=46;x+=2.4){
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.4,0.12,2.2), mat(0x241c12));
    tie.position.set(x,0.06,-52); scene.add(tie);
  }
  for(const rz of [-52.9,-51.1]){
    const rail = new THREE.Mesh(new THREE.BoxGeometry(96,0.14,0.16), mat(0x5a5a56));
    rail.position.set(0,0.16,rz); scene.add(rail);
  }

  W.spawnsSurvivor = [[-40,36],[38,40],[-44,-38],[44,-40]];
  W.spawnKiller = [0,20];
  return W;
}
