// Звуковой движок на WebAudio: без внешних файлов.
const Snd = {
  ctx:null, master:null, droneNodes:[], heartTimer:0, danger:0,
  start(){
    if(this.ctx) return;
    try{
      this.ctx = new (window.AudioContext||window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startDrone();
    }catch(e){ this.ctx=null; }
  },
  startDrone(){
    if(!this.ctx) return;
    const c=this.ctx;
    const o1=c.createOscillator(); o1.type='sawtooth'; o1.frequency.value=48;
    const o2=c.createOscillator(); o2.type='sine'; o2.frequency.value=49.3;
    const f=c.createBiquadFilter(); f.type='lowpass'; f.frequency.value=140;
    const g=c.createGain(); g.gain.value=0.06;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
    o1.start(); o2.start(); this.droneNodes=[o1,o2,g];
    // редкие завывания ветра
    const lfo=c.createOscillator(); lfo.frequency.value=0.07;
    const lg=c.createGain(); lg.gain.value=60;
    lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  },
  blip(freq,dur,type,vol){
    if(!this.ctx) return;
    const c=this.ctx, o=c.createOscillator(), g=c.createGain();
    o.type=type||'sine'; o.frequency.value=freq;
    g.gain.setValueAtTime(vol||0.2,c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime+dur);
  },
  noise(dur,vol,freq){
    if(!this.ctx) return;
    const c=this.ctx, n=c.sampleRate*dur, buf=c.createBuffer(1,n,c.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
    const s=c.createBufferSource(); s.buffer=buf;
    const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq||800; f.Q.value=0.7;
    const g=c.createGain(); g.gain.value=vol||0.25;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
  },
  repairTick(){ this.blip(140+Math.random()*60,0.05,'square',0.05); },
  hit(){ this.noise(0.25,0.5,300); this.blip(90,0.3,'sawtooth',0.3); },
  stun(){ this.noise(0.4,0.5,1200); this.blip(220,0.25,'square',0.2); },
  hookSnd(){ this.blip(70,0.8,'sawtooth',0.35); this.noise(0.5,0.3,200); },
  genDone(){ this.blip(520,0.4,'sine',0.25); this.blip(660,0.5,'sine',0.2); },
  whistle(){
    if(!this.ctx) return;
    const c=this.ctx;
    [311,392].forEach(fr=>{
      const o=c.createOscillator(), g=c.createGain();
      o.type='sine'; o.frequency.value=fr;
      g.gain.setValueAtTime(0.001,c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.3,c.currentTime+0.1);
      g.gain.setValueAtTime(0.3,c.currentTime+1.4);
      g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+2.2);
      const v=c.createOscillator(); v.frequency.value=6; const vg=c.createGain(); vg.gain.value=8;
      v.connect(vg); vg.connect(o.frequency); v.start();
      o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime+2.3); v.stop(c.currentTime+2.3);
    });
  },
  heartbeat(dt, danger){
    if(!this.ctx) return;
    this.heartTimer -= dt;
    if(this.heartTimer<=0 && danger>0){
      this.heartTimer = Math.max(0.35, 1.1 - danger*0.7);
      this.blip(55,0.12,'sine',0.28*danger);
      setTimeout(()=>this.blip(50,0.1,'sine',0.2*danger),150);
    }
  },
  setDanger(d){ this.danger=d; },
  whisper(){ this.noise(1.2,0.05,500); }
};
