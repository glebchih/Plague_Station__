/* Plague Station — звуковой движок (WebAudio) */
window.PSAudio = (function(){
  var ctx = null, master = null, ready = false;
  var heartTimer = 0, heartGainNode = null, ambGain = null;

  function init(){
    if(ready) return;
    try{
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
      ready = true;
      startAmbient();
    }catch(e){ console.warn('audio init failed', e); }
  }
  function resume(){ if(ctx && ctx.state === 'suspended') ctx.resume(); }

  // Фоновый гул: низкий гул + ветер
  function startAmbient(){
    ambGain = ctx.createGain(); ambGain.gain.value = 0.0; ambGain.connect(master);
    // низкий гул
    var o1 = ctx.createOscillator(); o1.type='sawtooth'; o1.frequency.value=41;
    var o2 = ctx.createOscillator(); o2.type='sine'; o2.frequency.value=54.6;
    var f = ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=140; f.Q.value=2;
    var g1 = ctx.createGain(); g1.gain.value=.25;
    o1.connect(f); o2.connect(f); f.connect(g1); g1.connect(ambGain);
    // ветер: шум через фильтр с медленной модуляцией
    var buf = ctx.createBuffer(1, ctx.sampleRate*4, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for(var i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    var noise = ctx.createBufferSource(); noise.buffer=buf; noise.loop=true;
    var nf = ctx.createBiquadFilter(); nf.type='bandpass'; nf.frequency.value=420; nf.Q.value=.6;
    var ng = ctx.createGain(); ng.gain.value=.05;
    var lfo = ctx.createOscillator(); lfo.frequency.value=.11;
    var lfoG = ctx.createGain(); lfoG.gain.value=260;
    lfo.connect(lfoG); lfoG.connect(nf.frequency);
    noise.connect(nf); nf.connect(ng); ng.connect(ambGain);
    o1.start(); o2.start(); noise.start(); lfo.start();
  }
  function ambient(on){ if(ambGain) ambGain.gain.linearRampToValueAtTime(on?1:0, ctx.currentTime+.8); }

  function env(g, t0, a, peak, d){
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0+a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0+a+d);
  }

  function tone(type, freq, peak, a, d, dest){
    if(!ready) return;
    var t0 = ctx.currentTime;
    var o = ctx.createOscillator(); o.type=type; o.frequency.value=freq;
    var g = ctx.createGain();
    o.connect(g); g.connect(dest||master);
    env(g, t0, a, peak, d);
    o.start(t0); o.stop(t0+a+d+.1);
    return {o:o,g:g};
  }

  function noiseBurst(peak, dur, freq, q){
    if(!ready) return;
    var t0 = ctx.currentTime;
    var len = Math.max(1, (dur+.1)*ctx.sampleRate);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for(var i=0;i<len;i++) d[i] = Math.random()*2-1;
    var src = ctx.createBufferSource(); src.buffer=buf;
    var f = ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq||800; f.Q.value=q||1;
    var g = ctx.createGain();
    src.connect(f); f.connect(g); g.connect(master);
    env(g, t0, .005, peak, dur);
    src.start(t0); src.stop(t0+dur+.2);
  }

  // Сердцебиение: интенсивность 0..1; вызывать каждый кадр с dt
  function updateHeart(intensity, dt){
    if(!ready || intensity<=0.01) return;
    heartTimer -= dt;
    if(heartTimer <= 0){
      var bpm = 55 + intensity*80;
      heartTimer = 60/bpm;
      var vol = Math.min(.5, .12 + intensity*.5);
      thump(vol); setTimeout(function(){ thump(vol*.6); }, Math.min(200, 16000/bpm*.28));
    }
  }
  function thump(vol){
    if(!ready) return;
    var t0 = ctx.currentTime;
    var o = ctx.createOscillator(); o.type='sine';
    o.frequency.setValueAtTime(64,t0); o.frequency.exponentialRampToValueAtTime(38,t0+.11);
    var g = ctx.createGain();
    o.connect(g); g.connect(master);
    env(g, t0, .008, vol, .13);
    o.start(t0); o.stop(t0+.2);
  }

  // Свисток поезда: аккорд из пилы
  function whistle(){
    if(!ready) return;
    [311,392,466].forEach(function(fr,i){
      var t0 = ctx.currentTime + i*.04;
      var o = ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=fr;
      var f = ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=1800;
      var g = ctx.createGain();
      o.connect(f); f.connect(g); g.connect(master);
      g.gain.setValueAtTime(.0001,t0);
      g.gain.exponentialRampToValueAtTime(.12,t0+.15);
      g.gain.setValueAtTime(.12,t0+1.1);
      g.gain.exponentialRampToValueAtTime(.0001,t0+1.7);
      o.start(t0); o.stop(t0+1.9);
    });
  }

  // Удар
  function hitSound(){ noiseBurst(.5,.12,900,1.2); tone('sine',110,.4,.005,.2); }
  // Оглушение паллетой
  function clang(){ tone('square',220,.25,.003,.35); noiseBurst(.35,.2,2400,3); }
  // Искра генератора (тик ремонта)
  function spark(){ noiseBurst(.14,.05,R(1200,3200),4); }
  // Генератор починен
  function genDone(){
    tone('sawtooth',196,.2,.01,.5); tone('sawtooth',294,.15,.01,.5);
    setTimeout(function(){ tone('sawtooth',392,.18,.01,.7); },120);
  }
  // Крюк: визг металла
  function hookSound(){ noiseBurst(.3,.4,1800,8); tone('sawtooth',520,.12,.01,.5); }
  // Спасение
  function rescueSound(){ tone('sine',440,.2,.01,.25); setTimeout(function(){tone('sine',660,.2,.01,.35);},90); }
  // Крик выжившего
  function scream(){
    if(!ready) return;
    var t0=ctx.currentTime;
    var o=ctx.createOscillator(); o.type='sawtooth';
    o.frequency.setValueAtTime(680,t0); o.frequency.exponentialRampToValueAtTime(290,t0+.5);
    var g=ctx.createGain(); var f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=900; f.Q.value=1.6;
    o.connect(f); f.connect(g); g.connect(master);
    env(g,t0,.02,.3,.55); o.start(t0); o.stop(t0+.8);
  }
  // Свисток локомотива отправления
  function departure(){ whistle(); setTimeout(whistle, 900); }
  // Клик интерфейса
  function click(){ tone('sine',740,.08,.002,.06); }
  // Победа/поражение
  function win(){ [392,494,587,784].forEach(function(fr,i){ setTimeout(function(){ tone('sine',fr,.2,.01,.8); }, i*180); }); }
  function lose(){ [311,262,196].forEach(function(fr,i){ setTimeout(function(){ tone('sawtooth',fr,.16,.01,.9); }, i*260); }); }

  return { init:init, resume:resume, ambient:ambient, updateHeart:updateHeart,
    whistle:whistle, hitSound:hitSound, clang:clang, spark:spark, genDone:genDone,
    hookSound:hookSound, rescueSound:rescueSound, scream:scream, departure:departure,
    click:click, win:win, lose:lose };
})();
