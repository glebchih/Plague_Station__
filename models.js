// Процедурные 3D-модели персонажей и процедурные анимации.
function mat(color){ return new THREE.MeshLambertMaterial({color:color}); }

// Гуманоид: торс, голова, руки и ноги с шарнирами для анимации.
function createHumanoid(o){
  const g = new THREE.Group();
  const body = mat(o.coat), skin = mat(o.skin), legs = mat(o.pants||o.coat), acc = mat(o.accent);
  const s = o.scale || 1;

  const pelvis = new THREE.Group(); pelvis.position.y = 0.95*s; g.add(pelvis);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52*s,0.62*s,0.3*s), body);
  torso.position.y = 0.31*s; pelvis.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.44*s,0.4*s,0.32*s), acc);
  vest.position.y = 0.34*s; pelvis.add(vest);

  const head = new THREE.Group(); head.position.y = 0.66*s; pelvis.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.26*s,0.28*s,0.26*s), skin);
  skull.position.y = 0.14*s; head.add(skull);
  if(o.hair){
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28*s,0.1*s,0.28*s), mat(o.hair));
    hair.position.y = 0.26*s; head.add(hair);
  }
  if(o.beard){
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.2*s,0.12*s,0.06*s), mat(0xd8d0c0));
    beard.position.set(0,0.06*s,0.14*s); head.add(beard);
  }
  if(o.moustache){
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16*s,0.04*s,0.05*s), mat(0xd8d2c8));
    m.position.set(0,0.08*s,0.14*s); head.add(m);
  }

  function limb(len, w, m, px, py, pz){
    const piv = new THREE.Group(); piv.position.set(px,py,pz);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w,len,w), m);
    b.position.y = -len/2; piv.add(b);
    return piv;
  }
  const armL = limb(0.58*s,0.14*s,body,-0.33*s,0.58*s,0);
  const armR = limb(0.58*s,0.14*s,body, 0.33*s,0.58*s,0);
  const legL = limb(0.92*s,0.17*s,legs,-0.14*s,0,0);
  const legR = limb(0.92*s,0.17*s,legs, 0.14*s,0,0);
  pelvis.add(armL); pelvis.add(armR); g.add(legL); g.add(legR);

  if(o.hat==='plague'){
    const mask = new THREE.Mesh(new THREE.ConeGeometry(0.09*s,0.34*s,8), mat(0xd8cfb0));
    mask.rotation.x = Math.PI/2; mask.position.set(0,0.1*s,0.22*s); head.add(mask);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3*s,0.32*s,0.03*s,16), mat(0x141210));
    brim.position.y = 0.28*s; head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16*s,0.18*s,0.16*s,16), mat(0x141210));
    crown.position.y = 0.36*s; head.add(crown);
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.045*s,0.045*s,0.05*s,10), mat(0x9adf8a));
    eye.rotation.x = Math.PI/2; eye.position.set(-0.07*s,0.16*s,0.14*s); head.add(eye);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.26*s,0.4*s,0.9*s,10), mat(o.coat));
    robe.position.y = -0.15*s; pelvis.add(robe);
  }

  g.traverse(function(m){ if(m.isMesh){ m.castShadow = true; } });
  return { group:g, pelvis, torso, head, armL, armR, legL, legR, s,
           phase: Math.random()*7, swing:0, attackT:0 };
}

// Процедурная анимация шага/бега/замаха. Камера при этом не дёргается.
function animateHumanoid(m, moving, speed, dt, attacking){
  m.phase += dt * (moving ? 4.5 + speed*1.6 : 1.2);
  const target = moving ? Math.min(1, speed/6) : 0;
  m.swing += (target - m.swing) * Math.min(1, dt*6);
  const sw = Math.sin(m.phase) * 0.85 * m.swing;
  m.legL.rotation.x = sw; m.legR.rotation.x = -sw;
  m.armL.rotation.x = -sw*0.7; m.armR.rotation.x = sw*0.7;
  m.pelvis.position.y = 0.95*m.s + Math.abs(Math.cos(m.phase))*0.045*m.swing;
  m.torso.rotation.z = Math.sin(m.phase)*0.04*m.swing;
  m.torso.rotation.x = m.swing*0.12;
  if(attacking > 0){
    m.attackT += dt*7;
    const a = Math.sin(Math.min(Math.PI, m.attackT));
    m.armR.rotation.x = -2.1*a;
    if(m.attackT > Math.PI){ m.attackT = 0; }
  } else { m.attackT = 0; }
}
