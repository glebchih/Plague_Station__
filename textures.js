/* Plague Station — процедурные текстуры (canvas) */
window.PSTex = (function(){
  function R(a,b){ return a + Math.random()*(b-a); }
  function make(size, draw, rx, ry){
    var c = document.createElement('canvas'); c.width = c.height = size;
    var x = c.getContext('2d'); draw(x, size);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if(rx||ry) t.repeat.set(rx||1, ry||1);
    t.anisotropy = 4;
    return t;
  }
  function blotch(x, s, colors, n, r0, r1, a0, a1){
    for(var i=0;i<n;i++){
      x.globalAlpha = R(a0,a1);
      x.fillStyle = colors[(Math.random()*colors.length)|0];
      var r = R(r0,r1);
      x.beginPath(); x.arc(Math.random()*s, Math.random()*s, r, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }

  var cache = {};
  function cached(name, fn){
    return function(){ if(!cache[name]) cache[name] = fn(); return cache[name]; };
  }

  // Земля: тёмная грязь с редкой травой
  var ground = cached('ground', function(){ return make(256, function(x,s){
    x.fillStyle = '#1d2118'; x.fillRect(0,0,s,s);
    blotch(x,s,['#171a12','#242a1c','#2b3122','#141710'],2600,1,5,.15,.6);
    x.globalAlpha=.5; x.strokeStyle='#2c3520';
    for(var i=0;i<420;i++){ x.lineWidth=R(.5,1.4); x.beginPath();
      var px=Math.random()*s, py=Math.random()*s;
      x.moveTo(px,py); x.quadraticCurveTo(px+R(-2,2),py-R(2,5),px+R(-3,3),py-R(4,9)); x.stroke(); }
    x.globalAlpha=1;
    blotch(x,s,['#101208','#0d0f0a'],50,2,7,.2,.4);
    blotch(x,s,['#3a4030'],30,1,2,.2,.45);
  },26,26); });

  // Доски: старое дерево
  var wood = cached('wood', function(){ return make(128, function(x,s){
    x.fillStyle='#4a3a28'; x.fillRect(0,0,s,s);
    var bw=s/4;
    for(var b=0;b<4;b++){
      x.fillStyle=['#4a3a28','#453524','#50402c','#3f3122'][b];
      x.fillRect(0,b*bw,s,bw-2);
      x.fillStyle='#241b10'; x.fillRect(0,b*bw+bw-2,s,2);
      x.strokeStyle='rgba(30,22,12,.55)';
      for(var g=0;g<9;g++){ x.lineWidth=R(.5,1.2); x.beginPath();
        var gy=b*bw+R(3,bw-4); x.moveTo(0,gy);
        x.bezierCurveTo(s*.3,gy+R(-3,3),s*.6,gy+R(-3,3),s,gy+R(-2,2)); x.stroke(); }
      x.globalAlpha=.6; x.fillStyle='#2a2014';
      x.beginPath(); x.arc(Math.random()*s, b*bw+bw/2, R(1.5,3.5),0,7); x.fill(); x.globalAlpha=1;
    }
    blotch(x,s,['#2c2115','#1a1208'],40,2,6,.1,.3);
  },2,2); });

  // Кирпич: старая кладка
  var brick = cached('brick', function(){ return make(256, function(x,s){
    x.fillStyle='#26221e'; x.fillRect(0,0,s,s);
    var bh=18,bw=42;
    for(var r=0;r*bh<s;r++){
      var off=(r%2)*bw/2;
      for(var cxx=-1;cxx*bw<s+bw;cxx++){
        var bx=cxx*bw+off, by=r*bh;
        x.fillStyle=['#4a2f28','#443026','#513530','#3e2c24','#563a33'][(Math.random()*5)|0];
        x.fillRect(bx+1.5,by+1.5,bw-3,bh-3);
        x.fillStyle='rgba(0,0,0,.25)'; x.fillRect(bx+1.5,by+bh-4,bw-3,2.5);
        if(Math.random()<.3){ x.fillStyle='rgba(20,14,10,.4)'; x.fillRect(bx+R(2,bw-8),by+R(2,bh-6),R(2,7),R(2,4)); }
      }
    }
    blotch(x,s,['#181410','#211a14'],60,3,14,.15,.4);
    blotch(x,s,['#2e3a28'],24,2,6,.1,.25);
  },3,2); });

  // Ржавый металл
  var rust = cached('rust', function(){ return make(128, function(x,s){
    x.fillStyle='#4c4c48'; x.fillRect(0,0,s,s);
    blotch(x,s,['#5a5a55','#43433f','#55554f'],700,1,4,.2,.6);
    blotch(x,s,['#7a4a24','#8a5a2e','#5f3a1c','#6e4220'],160,2,9,.2,.6);
    x.strokeStyle='rgba(30,26,20,.5)';
    for(var i=0;i<26;i++){ x.lineWidth=R(.5,1.5); x.beginPath();
      var px=Math.random()*s; x.moveTo(px,Math.random()*s*.4);
      x.lineTo(px+R(-6,6),Math.random()*s*.4+s*.6); x.stroke(); }
    x.globalAlpha=1;
    x.fillStyle='#33332f';
    for(var b=0;b<12;b++){ x.beginPath(); x.arc(R(6,s-6),R(6,s-6),2,0,7); x.fill(); }
  },1,1); });

  // Кора мёртвого дерева
  var bark = cached('bark', function(){ return make(128, function(x,s){
    x.fillStyle='#3a322a'; x.fillRect(0,0,s,s);
    x.strokeStyle='#241e18';
    for(var i=0;i<60;i++){ x.lineWidth=R(1,3.5); x.globalAlpha=R(.3,.8); x.beginPath();
      var px=Math.random()*s; x.moveTo(px,0);
      x.bezierCurveTo(px+R(-5,5),s*.33,px+R(-5,5),s*.66,px+R(-4,4),s); x.stroke(); }
    x.globalAlpha=1;
    blotch(x,s,['#4a4238','#2c2620'],120,1,4,.2,.5);
  },2,3); });

  // Камень
  var stone = cached('stone', function(){ return make(256, function(x,s){
    x.fillStyle='#2c2e30'; x.fillRect(0,0,s,s);
    var rows=6, cols=4;
    for(var r=0;r<rows;r++)for(var c=0;c<cols;c++){
      var w=s/cols, h=s/rows, off=(r%2)*w/2;
      x.fillStyle=['#3a3d40','#34373a','#3f4245','#313437'][(Math.random()*4)|0];
      x.fillRect(c*w+off+2, r*h+2, w-4, h-4);
      x.fillStyle='rgba(255,255,255,.04)'; x.fillRect(c*w+off+2, r*h+2, w-4, 2);
      x.fillStyle='rgba(0,0,0,.3)'; x.fillRect(c*w+off+2, r*h+h-4, w-4, 2);
    }
    blotch(x,s,['#20242a','#1c1e22'],70,3,12,.2,.4);
    blotch(x,s,['#2c3226'],30,2,7,.1,.3);
  },3,2); });

  // Металл локомотива
  var trainMetal = cached('trainMetal', function(){ return make(128, function(x,s){
    x.fillStyle='#23241f'; x.fillRect(0,0,s,s);
    blotch(x,s,['#2c2d27','#1c1d19','#31322c'],500,1,4,.2,.5);
    blotch(x,s,['#6a3c1c','#54301a'],60,2,7,.15,.4);
    x.strokeStyle='rgba(10,10,8,.6)';
    for(var i=0;i<18;i++){ x.lineWidth=R(.5,1.5); x.beginPath();
      var px=Math.random()*s; x.moveTo(px,0); x.lineTo(px+R(-4,4),s); x.stroke(); }
    x.globalAlpha=1;
  },2,1); });

  // Прозрачная дымка (спрайт)
  var fog = cached('fog', function(){ return make(128, function(x,s){
    x.clearRect(0,0,s,s);
    var g=x.createRadialGradient(s/2,s/2,4,s/2,s/2,s/2);
    g.addColorStop(0,'rgba(150,165,180,.55)');
    g.addColorStop(.55,'rgba(140,155,170,.22)');
    g.addColorStop(1,'rgba(140,155,170,0)');
    x.fillStyle=g; x.fillRect(0,0,s,s);
  }); });

  return { ground:ground, wood:wood, brick:brick, rust:rust, bark:bark, stone:stone, trainMetal:trainMetal, fog:fog };
})();
