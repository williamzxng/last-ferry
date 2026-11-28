// CC0 field recordings lead the mix; restrained procedural details sit behind them.
// Source and license information is in public/audio/CREDITS.md.
// The graph accepts an OfflineAudioContext as well, for repeatable audio checks.
export async function loadHarborRecordings(ctx) {
  const assets = [['wind','/audio/wind-in-trees.mp3'],['water','/audio/coastal-waves.mp3'],
    ['engine','/audio/marine-engine.mp3'],['hull','/audio/hull-water.mp3']];
  const results=await Promise.allSettled(assets.map(async ([name,url]) => {
    const response=await fetch(url);
    if(!response.ok)throw new Error('Could not load harbour recording: '+name);
    return {name,buffer:await ctx.decodeAudioData(await response.arrayBuffer())};
  }));
  const loaded=results.filter(result=>result.status==='fulfilled').map(result=>result.value);
  if(!loaded.length)throw new Error('No harbour recordings could be loaded');
  return loaded;
}

export function createHarborGraph(ctx, { seed = 7421 } = {}) {
  let randomState = seed >>> 0;
  const random = () => ((randomState = (1664525 * randomState + 1013904223) >>> 0) / 4294967296);
  const start = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0;
  const rumbleCut = ctx.createBiquadFilter();
  rumbleCut.type = 'highpass'; rumbleCut.frequency.value = 27;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -18; limiter.knee.value = 15;
  limiter.ratio.value = 3; limiter.attack.value = .015; limiter.release.value = .7;
  master.connect(rumbleCut).connect(limiter).connect(ctx.destination);

  const gain = (value, destination = master) => {
    const node = ctx.createGain(); node.gain.value = value; node.connect(destination); return node;
  };
  const pan = (value, destination = master) => {
    const node = ctx.createStereoPanner(); node.pan.value = value; node.connect(destination); return node;
  };
  const tone = (frequency, type, destination, when = start, end) => {
    const node = ctx.createOscillator();
    node.type = type; node.frequency.value = frequency; node.connect(destination);
    node.start(when);
    if (end !== undefined) {
      node.stop(end);
      node.onended = () => node.disconnect();
    }
    return node;
  };
  const lfo = (frequency, amount, parameter) => {
    const depth = gain(amount, parameter); return tone(frequency, 'sine', depth);
  };
  const generatedSea = gain(1);
  function noise(seconds, lowpass, level, position, rate, { air = 0, highpass = 20 } = {}) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      const white = random() * 2 - 1;
      brown = (brown + white * .032) / 1.025;
      data[i] = brown * (2.8 - air * 1.9) + white * (.035 + air * .38);
    }
    // A short overlap at the buffer seam prevents a recurring loop click.
    const seam = Math.floor(ctx.sampleRate * .12);
    for (let i = 0; i < seam; i++) {
      const f = i / seam;
      data[data.length - seam + i] = data[data.length - seam + i] * (1 - f) + data[i] * f;
    }
    const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
    source.loopStart = seam / ctx.sampleRate; source.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const location = pan(position,generatedSea), envelope = gain(level, location);
    const lowCut = ctx.createBiquadFilter(); lowCut.type = 'highpass'; lowCut.frequency.value = highpass;
    source.connect(lowCut).connect(filter).connect(envelope); source.start(start);
    return { envelope, filter, location };
  }

  // Independent slow envelopes keep port and starboard water from breathing in unison.
  const port = noise(13.7, 920, .24, -.72, .93);
  const starboard = noise(17.1, 720, .22, .68, 1.03);
  lfo(.091, .095, port.envelope.gain); lfo(.073, .085, starboard.envelope.gain);
  lfo(.049, 190, port.filter.frequency); lfo(.061, 150, starboard.filter.frequency);
  // Air occupies a different frequency band from the low water swell. Two slow
  // gusts and a drifting stereo position keep it from sounding like steady hiss.
  const wind = noise(19.3, 2900, .16, .12, .91, { air: .76, highpass: 180 });
  lfo(.037, .065, wind.envelope.gain); lfo(.083, .025, wind.envelope.gain);
  lfo(.027, 670, wind.filter.frequency); lfo(.021, .30, wind.location.pan);
  const wash = noise(11.3, 440, .16, -.26, 1.08);
  lfo(.18, .045, wash.envelope.gain);
  // Short, breathy wavelets lap against the near hull over the longer sea swell.
  const laps = noise(7.3, 1550, .060, -.40, .97, { air: .38, highpass: 160 });
  lfo(.29, .036, laps.envelope.gain); lfo(.47, .014, laps.envelope.gain);
  lfo(.23, 410, laps.filter.frequency);

  let recordingsLoaded=false,recordedMotor,recordedHull;
  function useRecordings(recordings) {
    if(recordingsLoaded)return;
    recordingsLoaded=true;
    const fieldMix=gain(0);
    for(const {name,buffer} of recordings) {
      // Join each natural recording across a long overlap. Preserve its original
      // fluctuations, rather than imposing a regular synthetic swell envelope.
      const overlap=Math.floor(buffer.sampleRate*Math.min(1.8,buffer.duration*.18));
      const length=buffer.length-overlap;
      const loop=ctx.createBuffer(buffer.numberOfChannels,length,buffer.sampleRate);
      let energy=0,peak=0;
      for(let channel=0;channel<buffer.numberOfChannels;channel++) {
        const source=buffer.getChannelData(channel),target=loop.getChannelData(channel);
        target.set(source.subarray(overlap));
        for(let i=0;i<overlap;i++) {
          const phase=i/(overlap-1)*Math.PI*.5;
          target[length-overlap+i]=source[buffer.length-overlap+i]*Math.cos(phase)+source[i]*Math.sin(phase);
        }
        for(const sample of target){energy+=sample*sample;peak=Math.max(peak,Math.abs(sample));}
      }
      const rms=Math.sqrt(energy/(length*buffer.numberOfChannels));
      const normalization=Math.min(.14/Math.max(rms,.001),.38/Math.max(peak,.001),4);
      const mix={wind:{pan:.08,level:.58,low:130,high:2600},water:{pan:-.12,level:.60,low:65,high:1900},
        engine:{pan:-.28,level:.34,low:42,high:1050},hull:{pan:-.34,level:.40,low:110,high:2400}}[name];
      if(!mix)continue;
      const position=pan(mix.pan,fieldMix);
      const motion=gain(1,position),level=gain(normalization*mix.level,motion);
      const highpass=ctx.createBiquadFilter();highpass.type='highpass';highpass.frequency.value=mix.low;
      const lowpass=ctx.createBiquadFilter();lowpass.type='lowpass';lowpass.frequency.value=mix.high;lowpass.Q.value=-3;
      const source=ctx.createBufferSource();source.buffer=loop;source.loop=true;
      source.playbackRate.value=1;
      source.connect(highpass).connect(lowpass).connect(level);source.start(ctx.currentTime);
      if(name==='engine'){
        recordedMotor={source,motion};
        generatedEngine.gain.setTargetAtTime(.18,ctx.currentTime,2.2);
      }
      if(name==='hull')recordedHull={source,motion};
    }
    const weatherPresent=['wind','water'].every(name=>recordings.some(r=>r.name===name));
    generatedSea.gain.setTargetAtTime(weatherPresent?.10:.45,ctx.currentTime,2.2);
    fieldMix.gain.setTargetAtTime(1,ctx.currentTime,2.2);
    const speed=previousSpeed<0?.52:previousSpeed;previousSpeed=-1;update(speed);
  }

  // A small working launch: subdued diesel fundamental, a soft harmonic and uneven pulse.
  const generatedEngine=gain(1,pan(-.26));
  const engine = gain(.9, generatedEngine);
  const engineBody = gain(.014, engine);
  const motor = tone(38, 'triangle', engineBody);
  const harmonic = tone(76.3, 'sine', gain(.009, engine));
  lfo(4.35, .0017, engineBody.gain); lfo(.19, .13, motor.frequency);
  const upperMotor = tone(114, 'sine', gain(.004, engine));
  const cabinMotor = tone(190, 'sine', gain(.0014, engine));

  // Quiet transformer/lighting hum belongs to the distant terminal on the right.
  // Keep it steady and much softer than the boat; upper harmonics carry on phones.
  const electricity = gain(1, pan(.56));
  tone(50, 'sine', gain(.0018, electricity));
  tone(100, 'sine', gain(.0022, electricity));
  tone(150, 'sine', gain(.0007, electricity));
  lfo(.14, .055, electricity.gain);

  // A quiet, short diffuse echo puts distant bells/horns behind the listener's boat.
  const echoInput = ctx.createGain(), echoDelay = ctx.createDelay(1);
  echoDelay.delayTime.value = .43;
  const echoFilter = ctx.createBiquadFilter(); echoFilter.type = 'lowpass'; echoFilter.frequency.value = 950;
  const feedback = gain(.12, echoDelay);
  echoInput.connect(echoDelay).connect(echoFilter);
  echoFilter.connect(feedback); echoFilter.connect(gain(.28, pan(.38)));

  function distantTone(at, frequency, length, level, position, kind = 'bell') {
    const envelope = ctx.createGain(), dry = pan(position);
    envelope.connect(dry); envelope.connect(echoInput);
    const t = start + at;
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(level, t + (kind === 'horn' ? 1.6 : .025));
    envelope.gain.exponentialRampToValueAtTime(.00001, t + length);
    const a = tone(frequency, 'sine', envelope, t, t + length + .1);
    const overtone = gain(kind === 'horn' ? .22 : .19, envelope);
    tone(frequency * (kind === 'horn' ? 2.004 : 2.76), 'sine', overtone, t, t + length + .1);
    if (kind === 'horn') {
      a.frequency.setValueAtTime(frequency - .9, t);
      a.frequency.linearRampToValueAtTime(frequency, t + 2.2);
    }
    a.onended = () => { a.disconnect(); envelope.disconnect(); overtone.disconnect(); dry.disconnect(); };
  }
  // Soft owl-like two-note calls and scattered insect chirrs, composed here
  // rather than sampled. Slow attacks and curved pitch avoid electronic pings.
  const birdWave = ctx.createPeriodicWave(new Float32Array([0,0,0,0]),new Float32Array([0,1,.12,.035]));
  function nightBird(at) {
    const position = .25 + random() * .55, pitch = 390 + random() * 65;
    for (const [offset,length,level] of [[0,.48,.0035],[.81,.83,.0045]]) {
      const t = start + at + offset, place = pan(position), envelope = ctx.createGain();
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 820;
      envelope.connect(filter); filter.connect(place); filter.connect(echoInput);
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(level,t+.13);
      envelope.gain.setTargetAtTime(.00001,t+length*.48,.13);
      const bird = tone(pitch,'sine',envelope,t,t+length+.4); bird.setPeriodicWave(birdWave);
      bird.frequency.setValueAtTime(pitch*.94,t);
      bird.frequency.exponentialRampToValueAtTime(pitch*1.045,t+.13);
      bird.frequency.exponentialRampToValueAtTime(pitch*.91,t+length);
      bird.onended=()=>{bird.disconnect();envelope.disconnect();filter.disconnect();place.disconnect();};
    }
  }
  function insects(at) {
    const position = random() < .5 ? -.65 : .72, pitch = 2550 + random() * 450;
    const count = 3 + Math.floor(random() * 3), t = start + at;
    const place = pan(position), envelope = gain(0,place);
    for(let i=0;i<count;i++) {
      const beat=t+i*.115;
      envelope.gain.setValueAtTime(.00001,beat);
      envelope.gain.linearRampToValueAtTime(.00075,beat+.023);
      envelope.gain.exponentialRampToValueAtTime(.00001,beat+.078);
    }
    const insect=tone(pitch,'sine',envelope,t,t+count*.115+.1);
    insect.frequency.setValueAtTime(pitch,t);
    insect.frequency.linearRampToValueAtTime(pitch*.975,t+count*.115);
    insect.onended=()=>{insect.disconnect();envelope.disconnect();place.disconnect();};
  }
  let bellAt = 8.7, hornAt = 26, creakAt = 5.3, birdAt = 13.6, insectAt = 4.1;
  function schedule(until) {
    // A short horizon in real time; offline tests can schedule an entire passage.
    while (birdAt < until) { nightBird(birdAt); birdAt += 39 + random() * 25; }
    while (insectAt < until) { insects(insectAt); insectAt += 15 + random() * 15; }
    while (bellAt < until) {
      distantTone(bellAt, 392, 5.8, .009, .60);
      bellAt += 22 + random() * 13;
    }
    while (hornAt < until) {
      distantTone(hornAt, 97.999, 9.5, .009, -.55, 'horn');
      hornAt += 49 + random() * 24;
    }
    while (creakAt < until) {
      const t = start + creakAt, length = 1.1 + random() * .5;
      const position = pan(-.32), envelope = gain(0, position);
      envelope.gain.setValueAtTime(0, t);
      envelope.gain.linearRampToValueAtTime(.0032, t + .18);
      envelope.gain.exponentialRampToValueAtTime(.00001, t + length);
      const wood = tone(175 + random() * 80, 'triangle', envelope, t, t + length + .1);
      wood.frequency.exponentialRampToValueAtTime(125 + random() * 60, t + length);
      wood.onended = () => { wood.disconnect(); envelope.disconnect(); position.disconnect(); };
      creakAt += 11 + random() * 8;
    }
  }
  let previousSpeed = -1;
  function update(speed) {
    const v = Math.max(0, Math.min(1.5, speed));
    if (Math.abs(v - previousSpeed) < .005) return;
    previousSpeed = v;
    motor.frequency.setTargetAtTime(34 + v * 7.5, ctx.currentTime, .8);
    harmonic.frequency.setTargetAtTime(68.3 + v * 15, ctx.currentTime, .8);
    upperMotor.frequency.setTargetAtTime(102 + v * 22.5, ctx.currentTime, .8);
    cabinMotor.frequency.setTargetAtTime(170 + v * 37.5, ctx.currentTime, .8);
    engine.gain.setTargetAtTime(.72 + v * .34, ctx.currentTime, .8);
    // The physical engine and close bow wash respond gently to the ferry's speed.
    // Their long loops remain independent of the visual fade/restart.
    if(recordedMotor){
      recordedMotor.source.playbackRate.setTargetAtTime(.94+v*.07,ctx.currentTime,1.2);
      recordedMotor.motion.gain.setTargetAtTime(.82+v*.30,ctx.currentTime,1.2);
    }
    if(recordedHull){
      recordedHull.source.playbackRate.setTargetAtTime(.97+v*.04,ctx.currentTime,1.4);
      recordedHull.motion.gain.setTargetAtTime(.60+v*.66,ctx.currentTime,1.4);
    }
  }
  return { master, start, schedule, update, useRecordings };
}

export function harborSound(onChange = () => {}) {
  let ctx, graph, enabled = false, paused = false, available = true, recorded = false;
  let suspension, scheduler, revision = 0;
  const notify = () => onChange({ enabled, paused, available, recorded, state: ctx?.state ?? 'idle' });
  const active = () => enabled && !paused && !document.hidden;
  function fail(error) {
    console.warn('Harbour audio could not start:', error);
    enabled = false; available = false; notify();
  }
  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Web Audio is unavailable');
    ctx = new Audio({ latencyHint: 'playback' });
    graph = createHarborGraph(ctx);
    // Playback starts on the gesture; recordings join smoothly when decoded.
    // A failed download/unsupported decoder retains the quiet generated fallback.
    void loadHarborRecordings(ctx).then(recordings=>{graph.useRecordings(recordings);recorded=true;notify();})
      .catch(error=>console.warn('Using generated harbour ambience:',error));
    ctx.addEventListener('statechange', notify);
  }
  function schedule() {
    if (ctx?.state === 'running') graph.schedule(ctx.currentTime - graph.start + 1.5);
  }
  async function sync() {
    const current = ++revision;
    clearTimeout(suspension); clearInterval(scheduler);
    if (!ctx) { notify(); return; }
    if (active()) {
      try {
        await ctx.resume();
        if (current !== revision) return;
        graph.master.gain.cancelScheduledValues(ctx.currentTime);
        graph.master.gain.setTargetAtTime(.82, ctx.currentTime, .65);
        schedule(); scheduler = setInterval(schedule, 700);
      } catch (error) { if (current === revision) fail(error); }
    } else {
      graph.master.gain.cancelScheduledValues(ctx.currentTime);
      graph.master.gain.setTargetAtTime(0, ctx.currentTime, .12);
      suspension = setTimeout(() => {
        if (current === revision && !active()) void ctx.suspend().catch(fail);
      }, 650);
    }
    notify();
  }
  async function toggle() {
    if (!available) return false;
    try {
      if (!ctx) init();
      enabled = !enabled;
      await sync();
    } catch (error) { fail(error); }
    return enabled;
  }
  function setPaused(value) {
    if (paused === value) return;
    paused = value; void sync();
  }
  document.addEventListener('visibilitychange', () => { void sync(); });
  notify();
  return { toggle, setPaused, update: speed => { if (ctx?.state === 'running') graph.update(speed); } };
}
