// Articulated paper layers for expedition monsters. Each creature draws its whole atlas in one mesh.
(function (CW) {
  'use strict';
  const TAU = 2 * Math.PI;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  function atlasArt(id, layout, image, T) {
    const [width, height] = layout.size;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    for (const [, , , x, y, w, h, sx, sy] of layout.layers) ctx.drawImage(image, sx, sy, w, h, x, y, w, h);
    const texture = new T.Texture(image);
    texture.minFilter = T.LinearFilter; texture.generateMipmaps = false;
    texture.encoding = T.sRGBEncoding; texture.needsUpdate = true;
    return { id, tex: texture, canvas, aspect: width / height, puppet: layout };
  }

  // 걷는 다리 판 (limb()가 움직이는 뼈) — 무릎에서 한 번 더 굽음 (2026-12-09, 형: 다리가 관절이 없는 것처럼, 던전까지 전부)
  const LEGS = { 'exmob-mouse': [3, 4], 'exmob-mole': [3, 4], 'exmob-golem': [3, 4], 'exmob-tablet': [3, 4], 'exmob-gecko': [1, 2, 3, 4], 'exmob-fox': [1, 2, 3, 4] };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // 다리 판의 엉덩이(뼈 자리 x%,y%)와 발끝(판 아래 가운데), 무릎은 그 가운데 — 그림 픽셀
  function legLine(layer, width, height) {
    const [, x, y, left, top, w, h] = layer, hx = x / 100 * width, hy = y / 100 * height, fx = left + w / 2, fy = top + h;
    return { hx, hy, fx, fy, kx: (hx + fx) / 2, ky: (hy + fy) / 2 };
  }

  function geometry(art, T) {
    const [width, height] = art.puppet.size, atlas = art.tex.image, legs = LEGS[art.id] || [];
    const positions = [], uvs = [], weights0 = [], weights1 = [], knees0 = [], knees1 = [], indices = [];
    for (const layer of art.puppet.layers) {
      const [bone, , , left, top, w, h, sx, sy] = layer;
      const wing = art.id === 'exmob-bat' && (bone === 1 || bone === 2);
      const leg = legs.indexOf(bone) >= 0, line = leg ? legLine(layer, width, height) : null;
      const cols = wing ? 8 : leg ? 2 : 1, rows = leg ? 10 : 1, first = positions.length / 3;
      for (let row = 0; row <= rows; row++) {
        for (let col = 0; col <= cols; col++) {
          const portion = col / cols, px = left + w * portion, py = top + h * row / rows;
          positions.push((px - width / 2) / height, 1 - py / height, 0);
          uvs.push((sx + w * portion) / atlas.width, 1 - (sy + h * row / rows) / atlas.height);
          const weights = [0,0,0,0,0,0,0,0], knees = [0,0,0,0,0,0,0,0];
          if (bone >= 0) weights[bone] = 1;
          if (wing) {
            const tip = clamp(bone === 1 ? (0.21 - px/width)*8 : (px/width - 0.74)*8, 0, 1);
            weights[bone] -= tip; weights[bone + 5] = tip;
          }
          if (leg) {
            const lx = line.fx - line.hx, ly = line.fy - line.hy, ll = lx * lx + ly * ly || 1;
            knees[bone] = smooth(0.36, 0.64, ((px - line.hx) * lx + (py - line.hy) * ly) / ll);
          }
          weights0.push(...weights.slice(0,4)); weights1.push(...weights.slice(4));
          knees0.push(...knees.slice(0,4)); knees1.push(...knees.slice(4));
        }
      }
      for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
        const a = first + r * (cols + 1) + i, b = a + cols + 1;
        indices.push(a,b,a+1, a+1,b,b+1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs,2));
    geo.setAttribute('aW0', new T.Float32BufferAttribute(weights0,4));
    geo.setAttribute('aW1', new T.Float32BufferAttribute(weights1,4));
    geo.setAttribute('aK0', new T.Float32BufferAttribute(knees0,4));
    geo.setAttribute('aK1', new T.Float32BufferAttribute(knees1,4));
    geo.setIndex(indices); geo.userData.cached = true;
    return geo;
  }

  function prepare(art, material) {
    const u = material.uniforms, [width, height] = art.puppet.size, legs = LEGS[art.id] || [];
    for (const layer of art.puppet.layers) {
      const [bone,x,y] = layer;
      if (bone >= 0) u.uBP.value[bone].set((x/100-0.5)*art.aspect, 1-y/100);
      if (u.uKP && legs.indexOf(bone) >= 0) { const L = legLine(layer, width, height); u.uKP.value[bone].set((L.kx - width / 2) / height, 1 - L.ky / height); }
    }
    if (art.id === 'exmob-bat') {
      u.uBP.value[6].set(-0.30*art.aspect,0.64);
      u.uBP.value[7].set(0.25*art.aspect,0.64);
    }
    if (art.id === 'exmob-tablet') {
      u.uBuried = {value:0};
      material.vertexShader = 'uniform float uBuried; varying float vFloor;\n' + material.vertexShader.replace(
        'gl_Position =', 'p.y -= uBuried; vFloor = p.y; gl_Position =');
      material.fragmentShader = 'varying float vFloor;\n' + material.fragmentShader.replace(
        'vec4 t = texture2D', 'if(vFloor < 0.0) discard; vec4 t = texture2D');
    }
  }

  // The wingtip turns about a second joint, following the motion of its shoulder.
  function wingTip(u, tip, shoulder, flex) {
    const P = u.uBP.value, A = u.uBA.value, TT = u.uBT.value;
    const dx = P[tip].x-P[shoulder].x, dy = P[tip].y-P[shoulder].y;
    const a = A[shoulder], c = Math.cos(a), s = Math.sin(a);
    A[tip] = a+flex;
    TT[tip].set(dx*c-dy*s-dx, dx*s+dy*c-dy);
  }

  function pose(m, dt, cameraCos, cameraSin, tiltSin) {
    const d = m.group.userData, an = d.anim, u = d.u, A = u.uBA.value, T = u.uBT.value;
    const dx = m.x - (an.lastX ?? m.x), dz = m.z - (an.lastZ ?? m.z);
    an.lastX = m.x; an.lastZ = m.z;
    if (!dt) return false;
    const travel = Math.hypot(dx,dz);
    const grounded = m.y < 0.025 && !m.stun && m.pull === undefined && Math.hypot(m.pvx || 0, m.pvz || 0) < 0.25;
    const walking = grounded && m.walk > 0.02 && !m.stun && m.pull === undefined;
    // 걸음 박자 (2026-12-09): 달려 들어올 때 보폭이 그대로라 초당 5~13번 — 다리가 떨리듯 지나갔음. 빠를수록 보폭을 늘려
    // 초당 2.4번(쥐·도마뱀 3.2번, 탑의 장갑 골렘 1.5번)까지만
    const stepLength = Math.max(d.h * (m.id === 'exmob-gecko' ? 0.39 : m.id === 'exmob-fox' ? 0.66 : 0.43),
      (dt > 0 ? travel / dt : 0) / (m.boss ? 1.5 : m.id === 'exmob-gecko' || m.id === 'exmob-mouse' ? 3.2 : 2.4));
    an.ph += walking ? travel / stepLength * TAU : 0;
    an.walk += ((walking ? clamp(travel/(dt*1.05),0,1) : 0)-an.walk) * Math.min(1,dt*10);
    an.t += dt;
    const phase = an.ph, s = Math.sin(phase), w = an.walk, time = an.t;
    const breath = Math.sin(time*2.4), hurt = m.hurt || 0;
    const KA = u.uKA ? u.uKA.value : null;
    for (let i = 0; i < 8; i++) { A[i]=0; T[i].set(0,0); if (KA) KA[i] = 0; }
    function limb(i, offset, swing, reach, lift) {
      const p = ((phase + offset) % TAU) / TAU;
      const feet = an.feet || (an.feet = []);
      const foot = feet[i] || (feet[i] = { planted: false, x: m.x, z: m.z });
      const face = d.face || 1;
      const stance = walking && p < 0.58;
      const stride = Math.sin(Math.PI * clamp((p - 0.58) / 0.42, 0, 1));
      const angle = -stride * swing * w;
      A[i] = angle;
      // 무릎: 발을 떼고 차고 나가는 앞쪽 절반에 가장 많이 접고(허벅지와 반대쪽), 디딜 때 폄
      if (KA) { const sp = clamp((p - 0.54) / 0.42, 0, 1); KA[i] = Math.pow(Math.sin(Math.PI * Math.min(1, sp * 1.25)), 1.2) * Math.min(1, swing * 2.1 + 0.25) * w; }
      if (stance && (!foot.planted || foot.face !== face)) {
        const lead = travel > 0 ? reach * d.h / travel : 0;
        foot.x = m.x + dx * lead; foot.z = m.z + dz * lead;
      }
      if (stance) {
        const x = foot.x - m.x, z = foot.z - m.z;
        T[i].set(clamp((x*cameraCos-z*cameraSin)*face/d.h,-reach*1.7,reach*1.7),
          clamp(-(x*cameraSin+z*cameraCos)*tiltSin/d.h,-lift,lift));
      } else {
        if(foot.planted) { foot.releaseX = foot.drawX; foot.releaseY = foot.drawY; }
        const swingPhase = clamp((p - .58) / .42, 0, 1);
        const blend = swingPhase * swingPhase * (3 - 2 * swingPhase);
        const forward = travel > 0 ? reach / travel : 0;
        const nextX = (dx*cameraCos-dz*cameraSin)*face*forward;
        const nextY = -(dx*cameraSin+dz*cameraCos)*tiltSin*forward;
        T[i].set(((foot.releaseX || 0)*(1-blend)+nextX*blend)*w,
          ((foot.releaseY || 0)*(1-blend)+nextY*blend+stride*lift)*w);
      }
      foot.drawX = T[i].x; foot.drawY = T[i].y;
      foot.planted = stance; foot.face = face;
    }
    A[0] = 0.035*breath - hurt*0.12;
    switch (m.id) {
      case 'exmob-mouse':
        limb(3,0,.34,.07,.065); limb(4,Math.PI,.34,.07,.065);
        A[1]=.09*s*w; A[2]=-.08*s*w;
        A[5]=Math.sin(phase-.65)*.19*w+.035*breath;
        break;
      case 'exmob-mole':
        limb(3,0,.2,.053,.045); limb(4,Math.PI,.2,.053,.045);
        A[1]=.19*s*w; A[2]=-.19*s*w;
        if(m.state==='surface'){A[1]-=.3;A[2]+=.3;}
        break;
      case 'exmob-golem':
        limb(3,0,0.22,0.055,0.095); limb(4,Math.PI,0.22,0.055,0.095);
        A[1] = -0.29*s*w - 0.38*m.atk + breath*0.045;
        A[2] = 0.29*s*w + 0.46*m.atk - breath*0.045;
        T[0].set(0.019*s*w, -Math.abs(s)*0.026*w);
        break;
      case 'exmob-core': {
        const wave = Math.sin(time*2.8);
        T[0].x = -clamp(m.vx || 0,-2,2)*.017;
        A[0] += 0.1*Math.sin(time*1.9); T[0].y = 0.026*wave;
        A[1] = -0.15 + 0.19*wave - 0.25*m.atk;
        A[2] = 0.15 - 0.19*Math.sin(time*2.8-0.45) + 0.25*m.atk;
        T[1].y = 0.04*Math.sin(time*2.8-0.7); T[2].y = -T[1].y;
        A[3]=0.085*wave; A[4]=-A[3]; A[5]=0.10*Math.sin(time*2.8-0.9);
        T[5].y=-0.025*wave;
        break;
      }
      case 'exmob-gecko':
        limb(1,0,0.36,0.067,0.077); limb(2,Math.PI,0.31,0.062,0.064);
        limb(3,Math.PI,0.39,0.078,0.082); limb(4,0,0.32,0.066,0.068);
        A[0] += s*w*0.085; T[0].y = -Math.abs(s)*w*0.018;
        A[5] = Math.sin(phase-0.85)*w*0.15 + breath*0.045;
        break;
      case 'exmob-bat': {
        const glide = clamp((1 + Math.sin(time*1.8)) * .7 - .22, 0, 1);
        const wingPhase = time*9.5 + .31*Math.sin(time*9.5);
        const beat = Math.sin(wingPhase), power = 0.14+0.86*glide;
        A[1] = -0.07 - beat*0.43*power; A[2] = -A[1];
        const flex = Math.sin(wingPhase-0.84)*0.33*power;
        wingTip(u,6,1,-flex); wingTip(u,7,2,flex);
        A[3]=0.19*Math.sin(time*4.1); A[4]=-A[3]*0.6;
        T[0].y=-beat*power*0.028; A[0]+=0.045*Math.sin(time*3.2);
        break;
      }
      case 'exmob-tablet': {
        const buried = u.uBuried.value;
        const push = m.state === 'unseal' ? Math.sin((1-buried)*Math.PI) : 0;
        limb(3,0,0.17,0.05,0.085); limb(4,Math.PI,0.17,0.05,0.085);
        A[1]=0.18*s*w+0.26*push+0.08*breath;
        A[2]=-0.18*s*w-0.26*push-0.08*breath;
        T[1].y=0.66*buried*buried-0.08*push; T[2].y=0.59*buried*buried-0.08*push;
        T[0].y=0.09*buried+0.015*breath;
        A[0]+=0.13*push; break;
      }
      case 'exmob-fox':
        limb(1,0,0.5,0.083,0.095); limb(2,m.sp>2.3 ? 0.8 : Math.PI,0.43,0.073,0.084);
        limb(3,Math.PI,0.54,0.092,0.102); limb(4,m.sp>2.3 ? Math.PI+0.72 : 0,0.45,0.077,0.083);
        A[0] += Math.sin(phase-0.3)*w*0.095; T[0].y = -0.023*Math.cos(phase)*w;
        A[5] = Math.sin(phase-0.85)*w*0.17 + Math.sin(time*2.1)*0.07;
        break;
    }
    // Let the gaze settle while shoulders and tail finish their stride.
    if (grounded && !m.flyer) {
      A[0] -= Math.sin(phase-.35)*w*.033;
      T[0].y -= w*(1-Math.cos(phase*2))*.005;
    }
    const sign = s>=0 ? 1 : -1, footstep = w>0.32 && an.lastS!==sign;
    an.lastS=sign;
    return footstep;
  }

  CW.expeditionPuppet = {atlasArt, geometry, prepare, pose};
})(window.CW);

