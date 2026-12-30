// Процедурные текстуры — рисуются на canvas при загрузке, без внешних файлов.
function canvasTex(size, draw, repX, repY){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if(repX) t.repeat.set(repX, repY || repX);
  return t;
}
function rnd(seed){ let s = seed; return function(){ s = (s*16807+11)%2147483647; return s/2147483647; }; }

function texGround(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#1c1810'; g.fillRect(0,0,s,s);
    const r=rnd(7);
    for(let i=0;i<2600;i++){ const x=r()*s,y=r()*s,v=r();
      g.fillStyle = v<0.5?'#241f14':(v<0.8?'#171310':'#2a2418');
      g.fillRect(x,y,1+r()*2,1+r()*2); }
    for(let i=0;i<26;i++){ g.fillStyle='rgba(10,8,5,0.55)'; g.beginPath();
      g.ellipse(r()*s,r()*s,8+r()*26,6+r()*16,r()*3,0,7); g.fill(); }
  },14,14);
}
function texWood(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#3a2c1c'; g.fillRect(0,0,s,s);
    const r=rnd(13);
    for(let p=0;p<8;p++){ const y=p*s/8, tone=0.85+r()*0.3;
      g.fillStyle='rgb('+Math.floor(58*tone)+','+Math.floor(44*tone)+','+Math.floor(28*tone)+')';
      g.fillRect(0,y,s,s/8-2);
      g.strokeStyle='rgba(20,14,8,0.8)'; g.beginPath(); g.moveTo(0,y+s/8-1); g.lineTo(s,y+s/8-1); g.stroke();
      for(let i=0;i<40;i++){ g.fillStyle='rgba(30,20,10,'+(0.08+r()*0.18)+')';
        g.fillRect(r()*s, y+r()*s/8, 3+r()*26, 1); }
      for(let i=0;i<3;i++){ const kx=r()*s; g.fillStyle='rgba(15,10,5,0.7)';
        g.beginPath(); g.ellipse(kx,y+s/16+r()*6,2+r()*2,s/22,0,0,7); g.fill(); }
    }
  },2,2);
}
function texMetal(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#4a4a48'; g.fillRect(0,0,s,s);
    const r=rnd(29);
    for(let i=0;i<2200;i++){ const x=r()*s,y=r()*s,v=r();
      g.fillStyle = v<0.45?'#3e3e3c':(v<0.75?'#565652':'#2e2e2c');
      g.fillRect(x,y,2,1+r()*2); }
    for(let i=0;i<70;i++){ g.fillStyle='rgba(122,70,26,'+(0.12+r()*0.4)+')';
      g.beginPath(); g.ellipse(r()*s,r()*s,2+r()*10,2+r()*8,r()*3,0,7); g.fill(); }
    g.strokeStyle='rgba(20,20,18,0.6)';
    for(let i=0;i<6;i++){ g.beginPath(); g.moveTo(r()*s,0); g.lineTo(r()*s,s); g.stroke(); }
  },1,1);
}
function texBrick(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#26221e'; g.fillRect(0,0,s,s);
    const r=rnd(41), bh=s/8, bw=s/4;
    for(let row=0;row<8;row++){
      const off = (row%2)*bw/2;
      for(let col=-1;col<5;col++){
        const x=col*bw+off, y=row*bh, t=0.8+r()*0.45;
        g.fillStyle='rgb('+Math.floor(96*t)+','+Math.floor(58*t)+','+Math.floor(44*t)+')';
        g.fillRect(x+2,y+2,bw-4,bh-4);
        g.fillStyle='rgba(0,0,0,'+(0.08+r()*0.2)+')'; g.fillRect(x+2,y+2,bw-4,bh-4);
      }
    }
  },2,2);
}
function texBark(){
  return canvasTex(128,(g,s)=>{
    g.fillStyle='#241a10'; g.fillRect(0,0,s,s);
    const r=rnd(57);
    for(let i=0;i<80;i++){ g.strokeStyle='rgba('+(30+r()*30)+','+(22+r()*20)+',12,0.7)';
      g.lineWidth=1+r()*3; g.beginPath(); const x=r()*s; g.moveTo(x,0);
      g.bezierCurveTo(x+(r()-0.5)*20,s*0.3,x+(r()-0.5)*20,s*0.7,x+(r()-0.5)*10,s); g.stroke(); }
  },1,3);
}
function texRoof(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#1c1a18'; g.fillRect(0,0,s,s);
    const r=rnd(71);
    for(let y=0;y<s;y+=14){ const t=0.7+r()*0.5;
      g.fillStyle='rgb('+Math.floor(52*t)+','+Math.floor(40*t)+','+Math.floor(32*t)+')';
      g.fillRect(0,y,s,12);
      for(let x=0;x<s;x+=18){ g.strokeStyle='rgba(10,8,6,0.9)'; g.beginPath();
        g.arc(x+9,y+12,8,Math.PI,0); g.stroke(); }
    }
  },3,3);
}
function texCobble(){
  return canvasTex(256,(g,s)=>{
    g.fillStyle='#161513'; g.fillRect(0,0,s,s);
    const r=rnd(83);
    for(let y=0;y<s;y+=22) for(let x=0;x<s;x+=26){
      const t=0.7+r()*0.5, o=(y/22%2)*13;
      g.fillStyle='rgb('+Math.floor(58*t)+','+Math.floor(56*t)+','+Math.floor(50*t)+')';
      g.beginPath(); g.ellipse(x+o+13,y+11,11,9,r()*0.6,0,7); g.fill();
    }
  },10,10);
}
window.TEXS = {};
function buildTextures(){
  TEXS.ground=texGround(); TEXS.wood=texWood(); TEXS.metal=texMetal();
  TEXS.brick=texBrick(); TEXS.bark=texBark(); TEXS.roof=texRoof(); TEXS.cobble=texCobble();
}
