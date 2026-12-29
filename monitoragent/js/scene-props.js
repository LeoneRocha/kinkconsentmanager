// Construtores 3D (Three.js): geometrias e texturas, cenários dos modos (palco e mesas do Escritório,
// degraus e placas do Pódio de corrida, arquibancada da Parede, anéis da Arena), robôs e aparência por status.
import { STATUS, ROLE, VIEWS } from "./constants.js";
import { state, els } from "./state.js";
import { escapeHtml, modelSuffix, agentHeading } from "./formatters.js";

export function roundedBoxGeometry(w, h, d, r, seg) {
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = geo.attributes.position;
  const hw = Math.max(0, w / 2 - r);
  const hh = Math.max(0, h / 2 - r);
  const hd = Math.max(0, d / 2 - r);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const cx = THREE.MathUtils.clamp(v.x, -hw, hw);
    const cy = THREE.MathUtils.clamp(v.y, -hh, hh);
    const cz = THREE.MathUtils.clamp(v.z, -hd, hd);
    let dx = v.x - cx, dy = v.y - cy, dz = v.z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      dx = dx / len * r; dy = dy / len * r; dz = dz / len * r;
      pos.setXYZ(i, cx + dx, cy + dy, cz + dz);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.28, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function floorTexture() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size / 2);
  grd.addColorStop(0, "#14203a");
  grd.addColorStop(0.55, "#0b1224");
  grd.addColorStop(1, "#060814");
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "rgba(94, 234, 212, 0.10)";
  g.lineWidth = 1;
  for (let i = 0; i <= 48; i++) {
    const p = (i / 48) * size;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, size); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(size, p); g.stroke();
  }
  for (let r = 36; r < 520; r += 42) {
    g.beginPath();
    g.strokeStyle = r % 84 === 0 ? "rgba(103, 232, 249, 0.28)" : "rgba(167, 139, 250, 0.16)";
    g.lineWidth = r % 84 === 0 ? 2 : 1;
    g.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Cenários por modo. layoutRef.current aponta para o layoutInfo calculado em scene.js; robots é o mapa de robôs.
export function createSceneryKit(scene, glow, horizon, layoutRef, robots) {
  // ---------- Cenários por modo ----------
  const scenery = {
    podio: { group: new THREE.Group(), opacity: 0, mats: [] },
    escritorio: { group: new THREE.Group(), opacity: 0, mats: [] },
    parede: { group: new THREE.Group(), opacity: 0, mats: [] },
    arena: { group: new THREE.Group(), opacity: 0, mats: [] },
  };
  function trackMat(mode, mat, baseOpacity) {
    mat.transparent = true;
    mat.userData.baseOpacity = baseOpacity == null ? (mat.opacity == null ? 1 : mat.opacity) : baseOpacity;
    mat.opacity = 0;
    scenery[mode].mats.push(mat);
    return mat;
  }
  scene.add(scenery.podio.group, scenery.escritorio.group, scenery.parede.group, scenery.arena.group);

  // Arena: o anel de horizonte existente passa a pertencer ao cenário da arena
  scene.remove(horizon);
  horizon.material = trackMat("arena", horizon.material, 0.35);
  scenery.arena.group.add(horizon);
  for (const rr of [6.2, 9.9, 13.6]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(rr, rr + 0.06, 128),
      trackMat("arena", new THREE.MeshBasicMaterial({ color: 0x3b4a6b, side: THREE.DoubleSide }), 0.55)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.015;
    scenery.arena.group.add(ring);
  }

  // Escritório (antigo modo Pódio: palco do orquestrador + mesinhas; estilo game dark/sci-fi)
  const podiumParts = {};
  {
    const g = scenery.escritorio.group;
    const px = -9.6;
    const slabMat = () => trackMat("escritorio", new THREE.MeshStandardMaterial({ color: 0x1a2236, roughness: 0.55, metalness: 0.35 }), 1);
    const edgeMat = (col, op) => trackMat("escritorio", new THREE.MeshBasicMaterial({ color: col }), op);

    const base = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.42, 7.2), slabMat());
    base.position.set(px, 0.21, 0.2);
    g.add(base);
    const baseEdge = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.06, 7.3), edgeMat(0x67e8f9, 0.85));
    baseEdge.position.set(px, 0.4, 0.2);
    g.add(baseEdge);

    const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.2, 4.0), trackMat("escritorio", new THREE.MeshStandardMaterial({ color: 0x232d45, roughness: 0.45, metalness: 0.4 }), 1));
    top.position.set(px, 0.42 + 0.6, 0.2);
    g.add(top);
    podiumParts.topHeight = 1.62;

    const topEdge = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.07, 4.1), edgeMat(0xf97316, 0.9));
    topEdge.position.set(px, 1.6, 0.2);
    g.add(topEdge);

    const band = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.12, 4.04), edgeMat(0x67e8f9, 0.7));
    band.position.set(px, 1.05, 0.2);
    g.add(band);

    const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 2.2), slabMat());
    step.position.set(px + 2.9, 0.42 + 0.15, 1.2);
    g.add(step);

    const glowPad = new THREE.Mesh(
      new THREE.CircleGeometry(1.7, 48),
      trackMat("escritorio", new THREE.MeshBasicMaterial({ color: 0x67e8f9, side: THREE.DoubleSide }), 0.22)
    );
    glowPad.rotation.x = -Math.PI / 2;
    glowPad.position.set(px, 1.635, 0.2);
    g.add(glowPad);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: 0x67e8f9, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    trackMat("escritorio", halo.material, 0.35);
    halo.scale.set(7, 7, 1);
    halo.position.set(px, 2.4, 0.2);
    g.add(halo);
    podiumParts.halo = halo;

    podiumParts.conveyors = new THREE.Group();
    g.add(podiumParts.conveyors);
    podiumParts.desks = new Map();
    podiumParts.deskRoot = new THREE.Group();
    g.add(podiumParts.deskRoot);
    podiumParts.sig = "";
  }

  function makeDesk() {
    const g = new THREE.Group();
    const bodyMat = trackMat("escritorio", new THREE.MeshStandardMaterial({ color: 0x4a5878, roughness: 0.45, metalness: 0.3 }), 1);
    const topM = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 0.86), bodyMat);
    topM.position.y = 0.66;
    g.add(topM);
    const legGeo = new THREE.BoxGeometry(0.08, 0.62, 0.08);
    for (const [x, z] of [[-0.52, -0.3], [0.52, -0.3], [-0.52, 0.3], [0.52, 0.3]]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(x, 0.31, z);
      g.add(leg);
    }
    const edge = new THREE.Mesh(new THREE.BoxGeometry(1.27, 0.025, 0.8), trackMat("escritorio", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.55));
    edge.position.y = 0.615;
    edge.scale.x = 1.16;
    g.add(edge);
    const cubeMat = trackMat("escritorio", new THREE.MeshStandardMaterial({
      color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.6, roughness: 0.25, metalness: 0.2,
    }), 0.92);
    const cube = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), cubeMat);
    cube.position.y = 0.98;
    cube.rotation.y = Math.PI / 5;
    g.add(cube);
    const cubeGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: 0x6b7280, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    trackMat("escritorio", cubeGlow.material, 0.5);
    cubeGlow.scale.set(1.3, 1.3, 1);
    cubeGlow.position.y = 1.0;
    g.add(cubeGlow);
    return { group: g, cube, cubeGlow, edge };
  }

  function rebuildPodiumScenery() {
    const info = layoutRef.current;
    if (!info || info.mode !== "escritorio") return;
    const sig = JSON.stringify([info.desks.map((d) => [d.id, d.x, d.y, d.z]), info.rows]);
    if (sig === podiumParts.sig) return;
    podiumParts.sig = sig;
    // mesinhas
    const wanted = new Set(info.desks.map((d) => d.id));
    for (const [id, desk] of podiumParts.desks) {
      if (!wanted.has(id)) {
        podiumParts.deskRoot.remove(desk.group);
        podiumParts.desks.delete(id);
      }
    }
    for (const d of info.desks) {
      let desk = podiumParts.desks.get(d.id);
      if (!desk) {
        desk = makeDesk();
        podiumParts.desks.set(d.id, desk);
        podiumParts.deskRoot.add(desk.group);
      }
      desk.group.position.set(d.x, d.y, d.z);
    }
    // esteiras por fileira
    while (podiumParts.conveyors.children.length) {
      podiumParts.conveyors.remove(podiumParts.conveyors.children[0]);
    }
    if (info.desks.length) {
      const xs = info.desks.map((d) => d.x);
      const minX = Math.min(...xs) - 1.6;
      const maxX = Math.max(Math.max(...xs) + 1.6, -4.2);
      for (let r = 0; r < info.rows; r++) {
        const z = info.frontZ - r * info.spacingZ;
        const y = r * 0.28;
        const belt = new THREE.Mesh(
          new THREE.BoxGeometry(maxX - minX, 0.06, 0.34),
          trackMat("escritorio", new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 }), 1)
        );
        belt.position.set((minX + maxX) / 2, y + 0.03, z + 0.15);
        podiumParts.conveyors.add(belt);
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(maxX - minX, 0.02, 0.06),
          trackMat("escritorio", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.8)
        );
        line.position.set((minX + maxX) / 2, y + 0.07, z + 0.15);
        podiumParts.conveyors.add(line);
        if (r > 0) {
          const riser = new THREE.Mesh(
            new THREE.BoxGeometry(maxX - minX + 0.4, y, 3.6),
            trackMat("escritorio", new THREE.MeshStandardMaterial({ color: 0x141b2d, roughness: 0.6, metalness: 0.3 }), 1)
          );
          riser.position.set((minX + maxX) / 2, y / 2, z);
          podiumParts.conveyors.add(riser);
        }
      }
    }
  }


  // Pódio de corrida (novo modo Pódio): 3 degraus por effort, sem mesas
  const raceParts = { root: new THREE.Group(), sig: "" };
  scenery.podio.group.add(raceParts.root);

  function racePlaqueTexture(text, css) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(6, 8, 16, 0.78)";
    const r = 26, x0 = 8, y0 = 8, w = c.width - 16, h = c.height - 16;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.arcTo(x0 + w, y0, x0 + w, y0 + h, r);
    ctx.arcTo(x0 + w, y0 + h, x0, y0 + h, r);
    ctx.arcTo(x0, y0 + h, x0, y0, r);
    ctx.arcTo(x0, y0, x0 + w, y0, r);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = css;
    ctx.stroke();
    ctx.fillStyle = css;
    ctx.font = "800 64px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, c.width / 2, c.height / 2 + 3);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function rebuildRaceScenery() {
    const info = layoutRef.current;
    if (!info || info.mode !== "podio" || !info.tiers) return;
    const sig = JSON.stringify(info.tiers.map((t) => [t.key, t.width, t.count]));
    if (sig === raceParts.sig) return;
    raceParts.sig = sig;
    const root = raceParts.root;
    while (root.children.length) {
      const ch = root.children[0];
      root.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const i = scenery.podio.mats.indexOf(o.material);
          if (i >= 0) scenery.podio.mats.splice(i, 1);
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    const maxW = Math.max(...info.tiers.map((t) => t.width));
    const back = info.tiers[0], front = info.tiers[info.tiers.length - 1];
    const baseDepth = (front.z + front.depth / 2) - (back.z - back.depth / 2) + 1.2;
    const baseZ = ((front.z + front.depth / 2) + (back.z - back.depth / 2)) / 2;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(maxW + 1.6, 0.16, baseDepth),
      trackMat("podio", new THREE.MeshStandardMaterial({ color: 0x10162a, roughness: 0.7, metalness: 0.3 }), 1)
    );
    base.position.set(0, 0.02, baseZ);
    root.add(base);
    const baseEdge = new THREE.Mesh(
      new THREE.BoxGeometry(maxW + 1.66, 0.03, baseDepth + 0.06),
      trackMat("podio", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.35)
    );
    baseEdge.position.set(0, 0.1, baseZ);
    root.add(baseEdge);

    info.tiers.forEach((t, ti) => {
      const h = t.y;
      // parte visível da face frontal: acima do degrau seguinte (mais baixo, à frente)
      const exposedBottom = ti < info.tiers.length - 1 ? info.tiers[ti + 1].y : 0.08;
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(t.width, h, t.depth),
        trackMat("podio", new THREE.MeshStandardMaterial({ color: t.body, roughness: 0.5, metalness: 0.4 }), 1)
      );
      block.position.set(t.x, h / 2, t.z);
      root.add(block);
      // tampo tingido com o metal do degrau (ouro / prata / bronze)
      const topPlate = new THREE.Mesh(
        new THREE.BoxGeometry(t.width - 0.12, 0.05, t.depth - 0.12),
        trackMat("podio", new THREE.MeshStandardMaterial({ color: t.color, emissive: t.color, emissiveIntensity: 0.12, roughness: 0.42, metalness: 0.55 }), 0.42)
      );
      topPlate.position.set(t.x, h + 0.02, t.z);
      root.add(topPlate);
      // friso luminoso na cor do metal (ouro / prata / bronze) na borda frontal do topo
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(t.width + 0.05, 0.07, 0.12),
        trackMat("podio", new THREE.MeshBasicMaterial({ color: t.color }), 0.95)
      );
      trim.position.set(t.x, h + 0.005, t.z + t.depth / 2 - 0.04);
      root.add(trim);
      const trimBack = new THREE.Mesh(
        new THREE.BoxGeometry(t.width + 0.05, 0.05, 0.08),
        trackMat("podio", new THREE.MeshBasicMaterial({ color: t.color }), 0.6)
      );
      trimBack.position.set(t.x, h + 0.005, t.z - t.depth / 2 + 0.04);
      root.add(trimBack);
      for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.05, t.depth),
          trackMat("podio", new THREE.MeshBasicMaterial({ color: t.color }), 0.6)
        );
        side.position.set(t.x + sx * (t.width / 2 - 0.02), h + 0.005, t.z);
        root.add(side);
      }
      // faixa metálica discreta logo abaixo do topo
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(t.width + 0.03, 0.1, t.depth + 0.03),
        trackMat("podio", new THREE.MeshStandardMaterial({ color: t.color, emissive: t.color, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.7 }), 0.9)
      );
      band.position.set(t.x, h - 0.16, t.z);
      root.add(band);
      // placa frontal em canvas texture
      const plaqueH = Math.min(0.62, (h - exposedBottom) * 0.62);
      const plaqueW = plaqueH * 4;
      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(plaqueW, plaqueH),
        trackMat("podio", new THREE.MeshBasicMaterial({ map: racePlaqueTexture(t.label, t.css), transparent: true }), 1)
      );
      plaque.position.set(t.x, (exposedBottom + h) / 2 - 0.06, t.z + t.depth / 2 + 0.02);
      root.add(plaque);
      // piso levemente iluminado onde os robôs ficam de pé
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(t.width - 0.5, t.depth - 0.6),
        trackMat("podio", new THREE.MeshBasicMaterial({ color: t.color, side: THREE.DoubleSide }), 0.2)
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(t.x, h + 0.012, t.z);
      root.add(pad);
    });
  }

  // Parede / arquibancada
  const wallParts = { tiers: new THREE.Group(), sig: "" };
  scenery.parede.group.add(wallParts.tiers);
  function rebuildWallScenery() {
    const info = layoutRef.current;
    if (!info || info.mode !== "parede") return;
    const sig = JSON.stringify([info.tiers, info.orchY, info.orchCount]);
    if (sig === wallParts.sig) return;
    wallParts.sig = sig;
    while (wallParts.tiers.children.length) wallParts.tiers.remove(wallParts.tiers.children[0]);
    const slab = () => trackMat("parede", new THREE.MeshStandardMaterial({ color: 0x182033, roughness: 0.55, metalness: 0.35 }), 1);
    for (const t of info.tiers) {
      const h = t.y + 0.12;
      const block = new THREE.Mesh(new THREE.BoxGeometry(t.width, h, 3.9), slab());
      block.position.set(0, h / 2 - 0.12, t.z - 0.2);
      wallParts.tiers.add(block);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(t.width + 0.04, 0.05, 0.08), trackMat("parede", new THREE.MeshBasicMaterial({ color: 0x67e8f9 }), 0.75));
      edge.position.set(0, t.y + 0.005, t.z + 1.72);
      wallParts.tiers.add(edge);
    }
    if (info.orchCount) {
      const h = info.orchY + 0.12;
      const w = Math.max(5.2, info.orchCount * 3.4 + 2);
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3.8), trackMat("parede", new THREE.MeshStandardMaterial({ color: 0x222c44, roughness: 0.5, metalness: 0.4 }), 1));
      block.position.set(0, h / 2 - 0.12, info.orchZ - 0.2);
      wallParts.tiers.add(block);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.06, 0.08), trackMat("parede", new THREE.MeshBasicMaterial({ color: 0xf97316 }), 0.85));
      edge.position.set(0, info.orchY + 0.005, info.orchZ + 1.68);
      wallParts.tiers.add(edge);
    }
  }

  function updateScenery(dt, t) {
    for (const mode of VIEWS) {
      const sc = scenery[mode];
      const target = state.view === mode ? 1 : 0;
      sc.opacity += (target - sc.opacity) * Math.min(1, dt * 4.5);
      if (Math.abs(target - sc.opacity) < 0.01) sc.opacity = target;
      sc.group.visible = sc.opacity > 0.005;
      for (const m of sc.mats) m.opacity = m.userData.baseOpacity * sc.opacity;
    }
    if (state.view === "escritorio") rebuildPodiumScenery();
    if (state.view === "parede") rebuildWallScenery();
    if (state.view === "podio") rebuildRaceScenery();
    // cubinhos das mesinhas acendem na cor do status
    for (const [id, desk] of podiumParts.desks) {
      const robot = robots.get(id);
      const st = robot ? robot.agent.status : "idle";
      const col = robot ? robot.statusColor : new THREE.Color(STATUS.idle.hex);
      desk.cube.material.emissive.copy(col);
      desk.cube.material.color.copy(col).multiplyScalar(0.8);
      desk.cube.material.emissiveIntensity = st === "idle" ? 0.55 : st === "working" ? 1.5 + Math.sin(t * 5) * 0.4 : 1.15;
      desk.cubeGlow.material.color.copy(col);
      desk.cubeGlow.material.userData.baseOpacity = st === "idle" ? 0.12 : st === "working" ? 0.7 : 0.45;
      desk.cube.rotation.y += dt * (st === "working" ? 1.6 : 0.3);
      desk.group.visible = !robot || !robot.leaving;
    }
    if (podiumParts.halo) podiumParts.halo.material.userData.baseOpacity = 0.28 + Math.sin(t * 1.3) * 0.06;
  }

  return { scenery, podiumParts, raceParts, wallParts, updateScenery };
}

// Robôs: geometrias compartilhadas, criação, descarte, aparência por status e balões (labels).
export function createRobotKit(scene, glow, robots) {
  const labelLayer = els.labels;


  const headGeo = roundedBoxGeometry(1.28, 1.02, 1.05, 0.28, 6);
  const visorGeo = roundedBoxGeometry(0.98, 0.62, 0.12, 0.16, 4);
  const torsoGeo = roundedBoxGeometry(0.78, 0.62, 0.58, 0.16, 4);
  const earGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.16, 18);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b3348, roughness: 0.34, metalness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.3, metalness: 0.4 });

  const zzzTex = (() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = "900 84px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(147, 197, 253, 0.85)";
    ctx.shadowBlur = 16;
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeText("Z", 64, 68);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText("Z", 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  })();
  function makeRobot(agent) {
    const root = new THREE.Group();
    root.userData.id = agent.id;

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.28, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0x1b2438, roughness: 0.45, metalness: 0.4, emissive: 0x111827, emissiveIntensity: 0.4 })
    );
    platform.position.y = 0.09;
    platform.rotation.y = Math.PI / 6;
    root.add(platform);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.18, 0.035, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.6, roughness: 0.3 })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.rotation.z = Math.PI / 6;
    rimRing.position.y = 0.2;
    root.add(rimRing);

    const holo = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.025, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.85 })
    );
    holo.rotation.x = Math.PI / 2;
    holo.position.y = 0.28;
    root.add(holo);

    const holo2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.015, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x6b7280, transparent: true, opacity: 0.55 })
    );
    holo2.rotation.x = Math.PI / 2;
    holo2.position.y = 0.3;
    root.add(holo2);

    const floater = new THREE.Group();
    floater.position.y = 0.55;
    root.add(floater);

    const torso = new THREE.Mesh(torsoGeo, bodyMat.clone());
    torso.position.y = 0.42;
    floater.add(torso);

    const chest = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 20),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, emissive: 0x6b7280, emissiveIntensity: 0.8 })
    );
    chest.position.set(0, 0.44, 0.3);
    floater.add(chest);

    function arm(side) {
      const g = new THREE.Group();
      g.position.set(side * 0.48, 0.58, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), bodyMat);
      g.add(shoulder);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.28, 4, 8), bodyMat);
      upper.position.y = -0.22;
      g.add(upper);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), darkMat);
      hand.position.y = -0.46;
      g.add(hand);
      g.rotation.z = side * 0.35;
      floater.add(g);
      return g;
    }
    const armL = arm(-1);
    const armR = arm(1);

    const head = new THREE.Group();
    head.position.y = 1.18;
    floater.add(head);

    const skull = new THREE.Mesh(headGeo, bodyMat.clone());
    head.add(skull);

    const visor = new THREE.Mesh(visorGeo, new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.2, metalness: 0.6 }));
    visor.position.set(0, 0.02, 0.5);
    head.add(visor);

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.2 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), eyeMat);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.145, 18, 14), eyeMat.clone());
    eyeL.position.set(-0.23, 0.08, 0.60);
    eyeR.position.set(0.23, 0.08, 0.60);
    head.add(eyeL, eyeR);

    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.022, 8, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35 })
    );
    smile.position.set(0, -0.1, 0.58);
    smile.rotation.z = Math.PI;
    head.add(smile);

    const earMat = bodyMat.clone();
    const earL = new THREE.Mesh(earGeo, earMat);
    const earR = new THREE.Mesh(earGeo, earMat);
    earL.rotation.z = Math.PI / 2;
    earR.rotation.z = Math.PI / 2;
    earL.position.set(-0.72, 0, 0);
    earR.position.set(0.72, 0, 0);
    head.add(earL, earR);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 }));
    antenna.position.y = 0.66;
    head.add(antenna);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x6b7280, emissiveIntensity: 0.6 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), bulbMat);
    bulb.position.y = 0.86;
    head.add(bulb);

    const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: 0x6b7280, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    glowSprite.scale.set(2.4, 2.4, 1);
    glowSprite.position.y = 1.3;
    floater.add(glowSprite);

    const badge = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: 0x22c55e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    badge.scale.set(0.55, 0.55, 1);
    badge.position.set(0.55, 1.85, 0.2);
    floater.add(badge);

    let crown = null;
    if (agent.role === "orchestrator") {
      crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.035, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 })
      );
      crown.rotation.x = Math.PI / 2.4;
      crown.position.y = 0.62;
      head.add(crown);
      root.scale.setScalar(1.18);
      platform.scale.set(1.25, 1.4, 1.25);
    }

    const zzzGroup = new THREE.Group();
    const zzzSprites = [];
    for (let i = 0; i < 3; i++) {
      const zMat = new THREE.SpriteMaterial({
        map: zzzTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const zSp = new THREE.Sprite(zMat);
      zSp.scale.set(0.32, 0.32, 1);
      zzzGroup.add(zSp);
      zzzSprites.push(zSp);
    }
    zzzGroup.visible = agent.status === "idle";
    floater.add(zzzGroup);
    const label = document.createElement("div");
    label.className = "robot-label";
    labelLayer.appendChild(label);

    root.traverse((obj) => { obj.userData.agentId = agent.id; });

    scene.add(root);
    return {
      id: agent.id,
      agent,
      root, floater, head, platform, rimRing, holo, holo2, armL, armR,
      eyeL, eyeR, smile, bulb, chest, glowSprite, badge, crown, zzzGroup, zzzSprites, label,
      target: new THREE.Vector3(),
      born: performance.now(),
      leaving: false,
      leaveAt: 0,
      phase: Math.random() * Math.PI * 2,
      statusColor: new THREE.Color(STATUS[agent.status].hex),
    };
  }

  function disposeRobot(robot) {
    scene.remove(robot.root);
    robot.label.remove();
    robot.root.traverse((obj) => {
      if (obj.geometry && obj.geometry !== headGeo && obj.geometry !== visorGeo && obj.geometry !== torsoGeo && obj.geometry !== earGeo) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose && m.dispose());
      }
    });
  }

  function applyStatusLook(robot, status, t) {
    const info = STATUS[status] || STATUS.idle;
    const col = new THREE.Color(info.hex);
    robot.statusColor.lerp(col, 0.08);
    const c = robot.statusColor;
    const idle = status === "idle";
    const working = status === "working";
    const done = status === "done";
    const waiting = status === "waiting" || status === "waiting_user";

    robot.rimRing.material.color.copy(c);
    robot.rimRing.material.emissive.copy(c);
    robot.rimRing.material.emissiveIntensity = idle ? 0.25 : working ? 1.6 : 1.1;
    robot.holo.material.color.copy(c);
    robot.holo2.material.color.copy(c);
    robot.holo.material.opacity = idle ? 0.28 : 0.9;
    robot.chest.material.color.copy(c);
    robot.chest.material.emissive.copy(c);
    robot.chest.material.emissiveIntensity = idle ? 0.2 : 1.3;

    const eyeGlow = idle ? 0.15 : working ? 1.8 : done ? 1.4 : 1.2;
    robot.eyeL.material.emissive.copy(idle ? new THREE.Color(0x9ca3af) : c);
    robot.eyeR.material.emissive.copy(idle ? new THREE.Color(0x9ca3af) : c);
    robot.eyeL.material.color.set(idle ? 0xcbd5e1 : 0xffffff);
    robot.eyeR.material.color.set(idle ? 0xcbd5e1 : 0xffffff);
    robot.eyeL.material.emissiveIntensity = eyeGlow;
    robot.eyeR.material.emissiveIntensity = eyeGlow;
    robot.smile.material.emissive.copy(idle ? new THREE.Color(0x6b7280) : c);
    robot.smile.material.emissiveIntensity = idle ? 0.15 : done ? 1.2 : 0.7;
    robot.smile.scale.setScalar(done ? 1.25 : 1);

    robot.bulb.material.emissive.copy(c);
    robot.glowSprite.material.color.copy(c);
    robot.glowSprite.material.opacity = idle ? 0.05 : working ? 0.38 : 0.22;
    robot.badge.material.opacity = done ? 0.95 : 0;
  }

  function updateLabel(robot) {
    const a = robot.agent;
    const st = STATUS[a.status];
    const compact = robots.size > 12 || state.view === "podio" || state.view === "escritorio" || state.view === "parede";
    const suffix = modelSuffix(a);
    robot.label.setAttribute("data-id", a.id);
    robot.label.className = "robot-label " + a.status + (compact ? " compact" : "") + (suffix ? " has-model" : "") + (state.selectedId === a.id ? " selected" : "");
    robot.label.title = agentHeading(a);
    robot.label.innerHTML =
      '<div class="ln">' + escapeHtml(a.name) + (suffix ? '<span class="lm">' + escapeHtml(suffix) + "</span>" : "") + "</div>" +
      '<div class="lr">' + escapeHtml(ROLE[a.role]) + "</div>" +
      '<div class="ls">' + escapeHtml(st.label) + (a.status === "done" ? " ✓" : "") + "</div>" +
      '<div class="lp">' + escapeHtml(a.currentStep || a.mainTask || "") + "</div>";
  }

  return { makeRobot, disposeRobot, applyStatusLook, updateLabel };
}
