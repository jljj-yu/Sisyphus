import { getSceneTheme } from './scene-theme.js';

// Visual seeds belong to the landscape alone. Nothing here consumes a gameplay
// roll, changes the clock or schedules a second animation loop.
const skies = {
  hill: ['seed', 19, true], taishan: ['pine', 14, true],
  huangshan: ['pine', 16, true], huashan: ['seed', 12, true],
  emei: ['pine', 21, true], puncak: ['pine', 20, true],
  fuji: ['petal', 22, true], alpine: ['snow', 46], snow: ['snow', 80],
  denali: ['snow', 66], everest: ['snow', 55],
  savanna: ['seed', 23, true], aconcagua: ['dust', 26, true],
  mars: ['dust', 39], asteroid: ['star', 29],
  city: ['lantern', 10], babel: ['lantern', 13],
  library: ['page', 12], 'endless-library': ['page', 15], 'memory-archive': ['page', 10],
  cosmos: ['star', 42], 'universe-spine': ['star', 47],
};
const winds = { auto: 1.2, click: 1.1, income: .9, balance: 1 };
const TAU = Math.PI * 2;
const unit = value => Math.min(1, Math.max(0, value));
const wrap = value => value - Math.floor(value);

function planSky(theme) {
  const [kind, count, birds] = skies[theme] ?? skies.hill;
  let seed = 17;
  for (const c of theme) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const motes = Array.from({ length: count }, () => ({
    x: random(), y: random(), turn: TAU * random(), depth: .42 + random() * .68,
    speed: .7 + random() * .65, tilt: random() - .5,
  }));
  return { kind, birds, motes, palette: getSceneTheme(theme) };
}

// Split tails and swept, tapering wings. Each bird alternates a short burst of
// wing beats with a glide, rather than replaying a rigid V-shaped silhouette.
function swallows(ctx, time, width, height, scale, alpha) {
  const span = width + 290 * scale;
  const lead = wrap(.53 + time / 33) * span - 95 * scale;
  const altitude = height * (width < 560 ? .33 : .205) + 13 * scale * Math.sin(time * .42);
  const flock = [[0, 0, 1], [-32, 11, .82], [-71, 15, .61], [-45, -10, .68], [-91, 30, .54]];
  for (const [dx, dy, depth] of flock) {
    const t = time + dy * .11;
    const swing = unit(.46 + Math.sin(t * 1.8)) * Math.sin(t * 14);
    const x = lead + (dx + 4 * Math.sin(t)) * scale;
    const y = altitude + (dy + 4 * Math.sin(t * 1.12)) * scale;
    if (x < -20 || x > width + 20) continue;
    const wing = 5 + 6.5 * swing;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.08 + Math.sin(t * .97) * .12);
    ctx.scale(scale * depth, scale * depth);
    ctx.globalAlpha = alpha * (.58 + depth * .32);
    ctx.fillStyle = '#26353b';
    ctx.beginPath();
    ctx.moveTo(8, -.6);
    ctx.quadraticCurveTo(5, -2.3, 3, -1.4);
    ctx.quadraticCurveTo(1, -wing * .75, -8, -wing - 1);
    ctx.quadraticCurveTo(-4, -wing * .56, -2, -.6);
    ctx.lineTo(-9, -1.1); ctx.lineTo(-5, .7); ctx.lineTo(-9, 3.3);
    ctx.lineTo(-2, 1.2);
    ctx.quadraticCurveTo(-.6, -wing * .38, 4, -wing * .76);
    ctx.lineTo(2.3, .8);
    ctx.quadraticCurveTo(5, 1.2, 8, -.6);
    ctx.fill();
    ctx.restore();
  }
}

function windMark(ctx, kind, flip, color) {
  if (kind === 'page') {
    // A curled corner, the shadow of the fold, two quiet strokes of text.
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(5, -6);
    ctx.quadraticCurveTo(7, -1, 5, 4); ctx.lineTo(2, 7);
    ctx.quadraticCurveTo(-2, 5, -6, 7); ctx.quadraticCurveTo(-4, 2, -6, -7); ctx.fill();
    ctx.fillStyle = '#98785d';
    ctx.beginPath(); ctx.moveTo(2, 7); ctx.lineTo(2, 3); ctx.lineTo(5, 4); ctx.fill();
    ctx.fillRect(-3, -3, 6, .7); ctx.fillRect(-3, -.8, 4, .7);
  } else if (kind === 'petal') {
    ctx.fillStyle = flip > 0 ? '#ffd4cf' : '#ffb2b4';
    ctx.beginPath(); ctx.moveTo(0, 5);
    ctx.bezierCurveTo(-6, 1, -4, -7, -.6, -4);
    ctx.lineTo(.1, -2.6); ctx.lineTo(.9, -4.1);
    ctx.bezierCurveTo(4, -6, 5, 1, 0, 5); ctx.fill();
    ctx.fillStyle = '#fff4e5'; ctx.beginPath(); ctx.ellipse(-1.8, -.7, .45, 2, -.3, 0, TAU); ctx.fill();
  } else if (kind === 'lantern') {
    ctx.fillStyle = '#fdc887';
    ctx.beginPath(); ctx.moveTo(-4, -5); ctx.quadraticCurveTo(0, -7, 4, -5);
    ctx.lineTo(2.5, 4); ctx.lineTo(-2.5, 4); ctx.fill();
    ctx.fillStyle = '#ffebab'; ctx.fillRect(-1.3, -3.2, 1.9, 6);
    ctx.fillStyle = '#cc7944'; ctx.fillRect(-2.7, 3, 5.4, 1.5);
    ctx.fillRect(-.5, 4, .8, 3);
  } else if (kind === 'pine') {
    ctx.fillStyle = flip > 0 ? '#c4ce97' : '#d7ad62';
    ctx.beginPath(); ctx.moveTo(-5, 1); ctx.quadraticCurveTo(-1, -2.5, 6, -1);
    ctx.quadraticCurveTo(.5, 2.1, -5, 1); ctx.fill();
  } else {
    ctx.fillStyle = '#ffe8b8';
    ctx.beginPath(); ctx.ellipse(-1.8, 0, 2.3, .95, -.45, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff0ce'; ctx.lineWidth = .65;
    ctx.beginPath(); ctx.moveTo(-.6, -.6); ctx.quadraticCurveTo(1, -2, 3, -1.6);
    ctx.moveTo(1.7, -1.6); ctx.lineTo(3.3, -3.3); ctx.stroke();
  }
}

function meteor(ctx, time, width, height, scale) {
  // A brief streak once in a long while. Subsequent trails cross different
  // parts of the open sky, leaving the mountain name and HUD in peace.
  const period = 14, elapsed = (time + 9) % period;
  if (elapsed > 1.25) return;
  const t = elapsed / 1.25, pass = Math.floor((time + 9) / period);
  const x = width * (.8 - .12 * (pass % 3) - .22 * t);
  const y = height * (.08 + .055 * (pass % 2) + .19 * t);
  const tail = Math.min(110 * scale, width * .16) * Math.sin(Math.PI * t);
  ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.atan2(height * .19, width * .22));
  ctx.globalAlpha = .82 * Math.sin(Math.PI * t);
  const trace = ctx.createLinearGradient(0, 0, tail + 1, 0);
  trace.addColorStop(0, '#fff1d9'); trace.addColorStop(1, '#b9cdff00');
  ctx.fillStyle = trace; ctx.beginPath(); ctx.moveTo(0, -1.1 * scale);
  ctx.lineTo(tail, 0); ctx.lineTo(0, .8 * scale); ctx.fill();
  ctx.fillStyle = '#fff6e1'; ctx.beginPath(); ctx.arc(0, 0, 1.65 * scale, 0, TAU); ctx.fill();
  ctx.restore();
}

// A thin wash of broken brushstrokes at two different depths. Bake each
// vapour bank once. Both move with the climb and drift when the wind blows.
export function createMist(theme){
  const {kind,motes,palette,birds}=planSky(theme);
  const stars=kind==='star',clear=stars||kind==='page'||kind==='lantern';
  const banks=clear?[]:[0,1].map(row=>{
    const cloud=document.createElement('canvas');
    cloud.width=600;cloud.height=136;
    const c=cloud.getContext('2d');
    const hue=kind==='dust'?'#ffd9af':kind==='snow'?'#eff6ff':palette.chromeInk;
    const wash=c.createRadialGradient(0,0,0,0,0,1);
    wash.addColorStop(0,hue+'bf');wash.addColorStop(.35,hue+'8b');wash.addColorStop(1,hue+'00');
    c.fillStyle=wash;
    for(let i=0;i<56;i++){
      const a=motes[(i+row*4)%motes.length],b=motes[(i*7+row)%motes.length];
      const w=18+90*a.y,h=(.055+b.y*.27)*w;
      const x=120+355*(.5+.48*Math.sin(i*2.41+row)),y=73+13*Math.cos(x*.037+row)+24*(b.x-.5);
      c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=.14+.28*a.x;
      c.fillRect(-1,-1,2,2);c.restore();
    }
    return cloud;
  });
  return function draw(c,time,w,h,travel,pet=false){
    const view=Math.max(w,h*.95);
    c.save();
    for(let i=0;i<banks.length;i++){
      const width=view*(i?.61:.84),range=w+width;
      const y=h*(i?.61:.405)+Math.sin(time*.16)*h*.019;
      const v=wrap((i?.46:1.08)+time*(i?.022:.011)-travel*(i?.00024:.00011));
      c.globalAlpha=(i?.26:.18)*(pet?.84:1);
      c.drawImage(banks[i],v*range-width,y-width*.112,width,width*.225);
    }
    if(pet){
      if(birds)swallows(c,time,w,h,.61,.86);
      if(stars)meteor(c,time,w,h,.55);
    }
    c.restore();
  };
}
function paint(ctx, sky, time, width, height, mist, travel) {
  const { kind, motes, palette } = sky;
  const scale = Math.max(.8, Math.min(1.4, Math.min(width, height) / 710));
  const cover = Math.max(width / 1000, height / 650);
  const amount = Math.ceil(motes.length * Math.min(1, Math.sqrt(width * height / 860000)));
  const star = kind === 'star', dust = kind === 'dust', snow = kind === 'snow';
  const ascending = kind === 'lantern' || kind === 'seed';
  const seconds = snow ? 24 : ascending ? 49 : 35;
  ctx.clearRect(0, 0, width, height);
  mist(ctx,time,width,height,travel);
  for (let i = 0; i < amount; i++) {
    const m = motes[i], t = time * m.speed, size = m.depth * scale;
    const wobble = Math.sin(t * .65 + m.turn);
    const drift = travel * m.depth * (star ? .000075 : .00052);
    const u = wrap(m.x - drift + (star ? 0 : t * (dust ? .038 : .009) * m.depth + wobble * .014));
    const v = star ? m.y : dust ? .14 + m.y * .7 + wobble * .013 :
      wrap(m.y + (ascending ? -1 : 1) * t * m.depth / seconds);
    const x = u * width, y = v * height * .78;
    // The road and rig share a 1000x650 cover-cropped frame. Keep a band of
    // open air above them even as the window changes shape or the camera pans.
    const road = height / 2 + 111 * cover - .33 * (x - width / 2);
    const clearance = unit((road - y - 90 * cover) / (50 * cover));
    const fade = unit(Math.min(u, 1 - u, v, 1 - v) * 9) * clearance;
    if (!fade) continue;
    const alpha = fade * (.36 + m.depth * .47);
    if (star) {
      const pulse = .52 + .47 * Math.sin(t * 1.28 + m.turn);
      ctx.globalAlpha = alpha * pulse;
      ctx.fillStyle = palette.chromeInk;
      ctx.beginPath(); ctx.arc(x, y, size, 0, TAU); ctx.fill();
      if (i % 6 === 0) {
        const r = size * 3.6 * pulse;
        ctx.fillRect(x - r, y - .34, 2 * r, .68); ctx.fillRect(x - .34, y - r, .68, 2 * r);
      }
    } else if (dust || snow) {
      ctx.globalAlpha = alpha * (dust ? .5 : .9);
      ctx.fillStyle = dust ? '#ffca8f' : '#edf9ff';
      ctx.beginPath();
      ctx.ellipse(x, y, size * (dust ? 2.6 + 10 * Math.abs(m.tilt) : 1.1), size * (dust ? .75 : 1.65), dust ? -.09 : -.48, 0, TAU);
      ctx.fill();
    } else {
      const flip = Math.cos(t * .99 + m.turn), lantern = kind === 'lantern';
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(lantern ? wobble * .15 : m.tilt * 3 + wobble * .72);
      ctx.scale(size * (lantern ? 1 : .24 + Math.abs(flip) * .76), size);
      windMark(ctx, kind, flip, palette.chromeInk);
      ctx.restore();
    }
  }
  if (sky.birds) swallows(ctx, time, width, height, scale, 1);
  if (star) meteor(ctx, time, width, height, scale);
  ctx.globalAlpha = 1;
}

export function createAtmosphere(scene=document.querySelector('#scene-art')) {
  const canvas = document.createElement('canvas');
  canvas.id = 'mountain-atmosphere';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:78%;pointer-events:none;user-select:none';
  const ctx = canvas.getContext('2d');
  if (!ctx || !scene) return { update() {}, frame() {} };
  scene.insertBefore(canvas, scene.querySelector('.scene-vignette')||scene.querySelector('#mountain-road-art'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sky, current, mist, paused, speed = 1, time = 0, last = null, dirty = true;
  let width = 0, height = 0, resize = true;
  new ResizeObserver(() => { resize = true; }).observe(scene);
  document.addEventListener('visibilitychange', () => { last = null; });
  function update(theme, routeKind, stopped) {
    const next = theme || 'hill';
    if (next !== current) {
      current = next;
      sky = planSky(current);
      mist = createMist(current);
      time = 0; dirty = true; last = null;
    }
    speed = winds[routeKind] ?? 1;
    paused = !!stopped;
  }
  function frame(now) {
    if (!sky || document.hidden || document.body.classList.contains('pet-mode')) {
      last = null;
      return;
    }
    if (resize) {
      resize = false;
      width = scene.clientWidth; height = scene.clientHeight;
      if (width && height) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_350_000 / (width * height * .78)));
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * .78 * dpr));
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / (height * .78), 0, 0);
        dirty = true;
      }
    }
    if (!width || !height) return;
    // Render a still on first load/resize even for reduced motion. Never catch
    // up the atmospheric clock after a pause, hidden tab or desktop companion.
    const frozen = paused || scene.trailFrozen || reduced.matches || document.body.classList.contains('reduce-motion');
    if (frozen) last = null;
    if (!dirty && (frozen || (last !== null && now - last < 49))) return;
    if (last !== null) time += Math.min(100, Math.max(0, now - last)) * .001 * speed;
    if (!frozen) last = now;
    paint(ctx, sky, time, width, height, mist, scene.trailTravel||0);
    dirty = false;
  }
  return { update, frame };
}
