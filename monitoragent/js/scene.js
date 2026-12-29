// Cena Three.js: inicialização, controles de órbita/zoom, raycasting, loop de animação,
// projeção dos balões/labels e fachada da cena (createMonitorScene -> window.MonitorScene).
import { VIEW_KEY, STATUS } from "./constants.js";
import { state, els, normalizeView, refreshViewButtons } from "./state.js";
import { selectAgent, matchesStatus } from "./ui.js";
import { glowTexture, floorTexture, createSceneryKit, createRobotKit } from "./scene-props.js";
import { computeLayout, VIEW_CAMERA } from "./scene-layouts.js";

const ANGRY_RED = new THREE.Color(0xef4444);

export function createMonitorScene() {
  if (!window.THREE) {
    els.fallback.hidden = false;
    document.getElementById("fallbackText").textContent = "A biblioteca Three.js local não carregou.";
    return;
  }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  } catch (e) {
    els.fallback.hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  els.scene.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070914);
  scene.fog = new THREE.FogExp2(0x070914, 0.018);

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 400);
  const glow = glowTexture();

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x243044, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(6, 12, 8);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x67e8f9, 0.45);
  rim.position.set(-8, 6, -6);
  scene.add(rim);
  const warm = new THREE.PointLight(0xf97316, 8, 28, 2);
  warm.position.set(0, 4.5, 2);
  scene.add(warm);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(70, 80),
    new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.85, metalness: 0.15 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const horizon = new THREE.Mesh(
    new THREE.RingGeometry(18, 18.25, 96),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  horizon.rotation.x = -Math.PI / 2;
  horizon.position.y = 0.02;
  scene.add(horizon);

  const particlesGeo = new THREE.BufferGeometry();
  const pCount = 420;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 70;
    pPos[i * 3 + 1] = Math.random() * 16 + 0.4;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 70;
  }
  particlesGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(particlesGeo, new THREE.PointsMaterial({
    color: 0x9be7ff, size: 0.12, map: glow, transparent: true, opacity: 0.7,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(particles);

    const robots = new Map();
    const layoutRef = { current: { meta: new Map() } };
    const { updateScenery } = createSceneryKit(scene, glow, horizon, layoutRef, robots);
    const { makeRobot, disposeRobot, applyStatusLook, updateLabel } = createRobotKit(scene, glow, robots);

    let lastCount = -1;
    const beams = new Map();

    let layoutInfo = { meta: new Map() };

    function layout(agents) {
      const result = computeLayout(agents, state.view);
      layoutInfo = result.layoutInfo;
      layoutRef.current = layoutInfo;
      return result.pos;
    }

  function parentOf(agent, agents) {
    if (agent.role === "orchestrator") return null;
    if (agent.parentId) {
      const p = agents.find((a) => a.id === agent.parentId);
      if (p) return p;
    }
    const orchs = agents.filter((a) => a.role === "orchestrator");
    if (orchs.length === 1) return orchs[0];
    if (orchs.length > 1) {
      const robot = robots.get(agent.id);
      if (!robot) return orchs[0];
      let best = orchs[0];
      let bestD = Infinity;
      for (const o of orchs) {
        const pr = robots.get(o.id);
        if (!pr) continue;
        const d = pr.root.position.distanceTo(robot.root.position);
        if (d < bestD) { bestD = d; best = o; }
      }
      return best;
    }
    return null;
  }

  function makeBeam(fromId, toId) {
    const group = new THREE.Group();
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(0, 2, 0), new THREE.Vector3());
    const geo = new THREE.TubeGeometry(curve, 24, 0.025, 6, false);
    const mat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35 });
    const tube = new THREE.Mesh(geo, mat);
    group.add(tube);
    const pulses = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      group.add(s);
      pulses.push(s);
    }
    scene.add(group);
    return { group, tube, curve, pulses, fromId, toId, key: fromId + "->" + toId };
  }

  function refreshBeams(agents) {
    const wanted = new Set();
    for (const a of agents) {
      const p = parentOf(a, agents);
      if (!p || p.id === a.id) continue;
      const key = p.id + "->" + a.id;
      wanted.add(key);
      if (!beams.has(key)) beams.set(key, makeBeam(p.id, a.id));
    }
    for (const [key, beam] of beams) {
      if (!wanted.has(key)) {
        scene.remove(beam.group);
        beam.tube.geometry.dispose();
        beam.tube.material.dispose();
        beams.delete(key);
      }
    }
  }

  function sync(agents) {
    const ids = new Set(agents.map((a) => a.id));
    for (const a of agents) {
      let robot = robots.get(a.id);
      if (!robot) {
        robot = makeRobot(a);
        robots.set(a.id, robot);
        robot.root.scale.setScalar(0.01);
        robot.fresh = true;
      } else if (robot.leaving) {
        robot.leaving = false;
      }
      robot.agent = a;
      updateLabel(robot);
    }
    for (const [id, robot] of robots) {
      if (!ids.has(id) && !robot.leaving) {
        robot.leaving = true;
        robot.leaveAt = performance.now();
      }
    }
    const positions = layout(agents.filter((a) => ids.has(a.id)));
    for (const [id, p] of positions) {
      const robot = robots.get(id);
      if (robot) {
        robot.target.copy(p);
        if (robot.fresh) {
          robot.root.position.copy(p);
          robot.fresh = false;
        }
      }
    }
    refreshBeams(agents);
    const alive = agents.length;
    if (alive !== lastCount) {
      lastCount = alive;
      frameAll(true);
    }
  }

  // camera orbit
  const orbit = {
    theta: state.view === "escritorio" ? 0.1 : state.view === "arena" ? 0.55 : 0,
    phi: 1.05,
    radius: 16,
    target: new THREE.Vector3(0, 0.8, 0),
    goalTheta: state.view === "escritorio" ? 0.1 : state.view === "arena" ? 0.55 : 0,
    goalPhi: 1.05,
    goalRadius: 16,
    goalTarget: new THREE.Vector3(0, 0.8, 0),
  };

  function applyCamera() {
    const side = window.innerWidth > 820 ? 360 : 0;
    const top = 150;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.setViewOffset(window.innerWidth, window.innerHeight, side * 0.28, -top * 0.08, window.innerWidth, window.innerHeight);
    camera.updateProjectionMatrix();
    const sp = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sp * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sp * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  }

  function frameAll(animate) {
    const cam = VIEW_CAMERA[state.view] || VIEW_CAMERA.arena;
    if (state.view === "arena") {
      let maxR = 5;
      let cx = 0, cz = 0, n = 0;
      for (const robot of robots.values()) {
        if (robot.leaving) continue;
        cx += robot.target.x;
        cz += robot.target.z;
        n++;
      }
      if (n) { cx /= n; cz /= n; }
      for (const robot of robots.values()) {
        if (robot.leaving) continue;
        maxR = Math.max(maxR, Math.hypot(robot.target.x - cx, robot.target.z - cz) + 2.4);
      }
      const fov = THREE.MathUtils.degToRad(camera.fov);
      const aspect = Math.max(0.6, (window.innerWidth - (window.innerWidth > 820 ? 360 : 0)) / window.innerHeight);
      const distV = maxR / Math.tan(fov / 2);
      const distH = maxR / (Math.tan(fov / 2) * aspect);
      const dist = Math.max(distV, distH) * 1.12 + 2.6;
      orbit.goalTarget.set(cx, 0.7, cz);
      orbit.goalRadius = THREE.MathUtils.clamp(dist, 9, 90);
      orbit.goalPhi = cam.phi;
    } else {
      frameBounds(cam);
    }
    if (!animate) {
      orbit.target.copy(orbit.goalTarget);
      orbit.radius = orbit.goalRadius;
      orbit.phi = orbit.goalPhi;
    }
  }

  // Enquadra a caixa que contém todos os robôs (e o cenário do modo), vista do ângulo atual,
  // dentro da área livre entre o cabeçalho, o painel lateral e a barra inferior.
  function frameBounds(cam) {
    const pts = [];
    for (const robot of robots.values()) {
      if (robot.leaving) continue;
      const p = robot.target;
      const tall = robot.agent.role === "orchestrator" ? 4.4 : 3.9;
      for (const x of [p.x - 1.4, p.x + 1.4]) for (const z of [p.z - 1.5, p.z + 2.3]) {
        pts.push(new THREE.Vector3(x, p.y - 0.1, z));
        pts.push(new THREE.Vector3(x, p.y + tall, z));
      }
    }
    if (state.view === "escritorio") {
      pts.push(new THREE.Vector3(-14.4, 0, -3.8), new THREE.Vector3(-4.8, 3.2, 4.2));
    }
    if (state.view === "podio" && layoutInfo && layoutInfo.tiers) {
      for (const t of layoutInfo.tiers) {
        pts.push(new THREE.Vector3(t.x - t.width / 2 - 0.3, -0.05, t.z - t.depth / 2));
        pts.push(new THREE.Vector3(t.x + t.width / 2 + 0.3, t.y + 4.9, t.z + t.depth / 2 + 0.3));
      }
    }
    if (!pts.length) pts.push(new THREE.Vector3(-4, 0, -4), new THREE.Vector3(4, 3, 4));
    const box = new THREE.Box3().setFromPoints(pts);
    const center = box.getCenter(new THREE.Vector3());
    const corners = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z));

    const W = window.innerWidth, H = window.innerHeight;
    const sideW = W > 820 ? 360 : 0;
    const area = { left: 24, right: W - sideW - 24, top: 168, bottom: H - (W > 820 ? 118 : H * 0.42 + 70) };
    const saved = { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius, target: orbit.target.clone() };
    orbit.theta = orbit.goalTheta;
    orbit.phi = cam.phi;

    function measure(radius, target) {
      orbit.radius = radius;
      orbit.target.copy(target);
      applyCamera();
      camera.updateMatrixWorld(true);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const c of corners) {
        const v = c.clone().project(camera);
        const sx = (v.x * 0.5 + 0.5) * W;
        const sy = (-v.y * 0.5 + 0.5) * H;
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
      return { minX, maxX, minY, maxY };
    }

    const target = center.clone();
    let radius = 24;
    for (let iter = 0; iter < 14; iter++) {
      const m = measure(radius, target);
      const scale = Math.max((m.maxX - m.minX) / (area.right - area.left), (m.maxY - m.minY) / (area.bottom - area.top));
      radius = THREE.MathUtils.clamp(radius * scale * 1.02, 6, 160);
      // centraliza o conteúdo na área livre deslocando o alvo no plano da câmera
      const m2 = measure(radius, target);
      const cx = (m2.minX + m2.maxX) / 2, cy = (m2.minY + m2.maxY) / 2;
      const wantX = (area.left + area.right) / 2, wantY = (area.top + area.bottom) / 2;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      const worldPerPx = (2 * radius * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / H;
      target.addScaledVector(right, (cx - wantX) * worldPerPx);
      target.addScaledVector(up, -(cy - wantY) * worldPerPx);
    }
    orbit.theta = saved.theta; orbit.phi = saved.phi; orbit.radius = saved.radius; orbit.target.copy(saved.target);
    orbit.goalTarget.copy(target);
    orbit.goalRadius = radius;
    orbit.goalPhi = cam.phi;
  }

  function focusAgent(id) {
    const robot = robots.get(id);
    if (!robot) return;
    orbit.goalTarget.copy(robot.root.position).add(new THREE.Vector3(0, 1.1, 0));
    orbit.goalRadius = Math.min(orbit.goalRadius, 11);
    orbit.goalRadius = 10;
  }

  function resetCamera() {
    const cam = VIEW_CAMERA[state.view] || VIEW_CAMERA.arena;
    orbit.goalTheta = cam.theta;
    orbit.goalPhi = cam.phi;
    frameAll(true);
  }

  function setViewMode(mode, persist) {
    mode = normalizeView(mode);
    if (!mode) return;
    state.view = mode;
    if (persist !== false) {
      try { localStorage.setItem(VIEW_KEY, mode); } catch (e) { /* ignora */ }
    }
    refreshViewButtons();
    if (state.agents.length) sync(state.agents);
    resetCamera();
  }

  let dragging = false;
  let lastX = 0, lastY = 0;
  let moved = 0;
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    moved += Math.abs(dx) + Math.abs(dy);
    orbit.goalTheta -= dx * 0.005;
    orbit.goalPhi = THREE.MathUtils.clamp(orbit.goalPhi + dy * 0.005, 0.35, 1.42);
  });
  canvas.addEventListener("pointerup", (e) => {
    dragging = false;
    if (moved < 6) pick(e);
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    orbit.goalRadius = THREE.MathUtils.clamp(orbit.goalRadius * (e.deltaY > 0 ? 1.08 : 0.92), 5, 110);
  }, { passive: false });

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function pickAgentAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (const h of hits) {
      let obj = h.object;
      while (obj && !obj.userData.agentId) obj = obj.parent;
      if (obj && obj.userData.agentId && robots.has(obj.userData.agentId)) return obj.userData.agentId;
    }
    return null;
  }

  function pick(e) {
    const id = pickAgentAt(e.clientX, e.clientY);
    if (id) selectAgent(id, true);
  }

  function robotAnchor(id) {
    const robot = robots.get(id);
    if (!robot || !robot.label || robot.label.style.display === "none") return null;
    const r = robot.label.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { x: r.left + r.width / 2, top: r.top, bottom: r.bottom, visible: true };
  }

  function setAngry(id, ms) {
    const robot = robots.get(id);
    if (!robot) return;
    robot.angryUntil = performance.now() + (ms || 2600);
    if (!robot.angryMats) {
      const mats = [];
      robot.floater.traverse((obj) => {
        const list = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
        for (const m of list) {
          if (!m || mats.some((x) => x.m === m)) continue;
          mats.push({
            m,
            color: m.color ? m.color.clone() : null,
            emissive: m.emissive ? m.emissive.clone() : null,
          });
        }
      });
      robot.angryMats = mats;
    }
  }

  function applyAnger(robot, now) {
    if (!robot.angryUntil) return;
    if (now < robot.angryUntil) {
      const left = robot.angryUntil - now;
      const amp = Math.min(1, left / 400);
      robot.floater.position.x = Math.sin(now / 28) * 0.16 * amp;
      robot.floater.rotation.z = Math.sin(now / 45) * 0.12 * amp;
      if (robot.angryMats) {
        for (const it of robot.angryMats) {
          if (it.color) it.m.color.copy(it.color).lerp(ANGRY_RED, 0.7);
          if (it.emissive) it.m.emissive.copy(it.emissive).lerp(ANGRY_RED, 0.55);
        }
      }
      robot.label.classList.add("angry");
    } else {
      robot.angryUntil = 0;
      robot.floater.position.x = 0;
      robot.floater.rotation.z = 0;
      if (robot.angryMats) {
        for (const it of robot.angryMats) {
          if (it.color) it.m.color.copy(it.color);
          if (it.emissive) it.m.emissive.copy(it.emissive);
        }
      }
      robot.label.classList.remove("angry");
    }
  }


  function separateLabels() {
    const items = [];
    for (const robot of robots.values()) {
      if (!robot.labelVisible || robot.leaving) continue;
      const w = robot.label.offsetWidth || 140;
      const h = robot.label.offsetHeight || 48;
      items.push({ robot, x: robot.labelX, cy: robot.labelY, w, h, below: !!robot.labelBelow });
    }
    const sideW = window.innerWidth > 820 ? 360 : 0;
    const rightLimit = window.innerWidth - sideW - 8;
    for (const it of items) {
      const half = it.w / 2;
      if (it.x + half > rightLimit) it.x = rightLimit - half;
      if (it.x - half < 8) it.x = 8 + half;
    }
    for (let pass = 0; pass < 6; pass++) {
      let movedAny = false;
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          const overlapX = Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6;
          const overlapY = Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 + 4;
          if (!overlapX || !overlapY) continue;
          movedAny = true;
          const gap = (a.h + b.h) / 2 + 6;
          if (a.below && b.below) {
            if (a.cy <= b.cy) b.cy = a.cy + gap; else a.cy = b.cy + gap;
          } else if (!a.below && !b.below) {
            if (a.cy <= b.cy) a.cy = b.cy - gap; else b.cy = a.cy - gap;
          } else {
            // um acima e outro abaixo: separa cada um para o seu lado
            const mid = (a.cy + b.cy) / 2;
            if (a.below) { a.cy = Math.max(a.cy, mid + gap / 2); b.cy = Math.min(b.cy, mid - gap / 2); }
            else { b.cy = Math.max(b.cy, mid + gap / 2); a.cy = Math.min(a.cy, mid - gap / 2); }
          }
        }
      }
      if (!movedAny) break;
    }
    for (const it of items) {
      it.robot.label.style.left = it.x + "px";
      const top = it.below ? it.cy - it.h / 2 : it.cy + it.h / 2;
      it.robot.label.style.top = top + "px";
    }
  }

  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const projected = new THREE.Vector3();

  function updateBeams(t) {
    for (const beam of beams.values()) {
      const from = robots.get(beam.fromId);
      const to = robots.get(beam.toId);
      if (!from || !to || from.leaving || to.leaving) {
        beam.group.visible = false;
        continue;
      }
      beam.group.visible = true;
      const a = from.root.position.clone().add(new THREE.Vector3(0, 1.5, 0));
      const b = to.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.y += 1.6 + a.distanceTo(b) * 0.08;
      beam.curve.v0.copy(a);
      beam.curve.v1.copy(mid);
      beam.curve.v2.copy(b);
      beam.tube.geometry.dispose();
      beam.tube.geometry = new THREE.TubeGeometry(beam.curve, 28, 0.028, 6, false);
      const st = to.agent.status;
      const col = new THREE.Color(STATUS[st].hex);
      beam.tube.material.color.copy(col);
      const active = st === "working";
      beam.tube.material.opacity = st === "idle" ? 0.12 : active ? 0.75 : 0.4;
      beam.pulses.forEach((p, i) => {
        const speed = active ? 0.55 : st === "idle" ? 0.08 : 0.22;
        const u = (t * speed + i / beam.pulses.length) % 1;
        beam.curve.getPoint(u, tmp);
        p.position.copy(tmp);
        p.material.color.copy(col);
        p.visible = st !== "idle" || i === 0;
        const s = active ? 1.3 : 0.8;
        p.scale.setScalar(s);
      });
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();

    orbit.theta += (orbit.goalTheta - orbit.theta) * 0.08;
    orbit.phi += (orbit.goalPhi - orbit.phi) * 0.08;
    orbit.radius += (orbit.goalRadius - orbit.radius) * 0.08;
    orbit.target.lerp(orbit.goalTarget, 0.08);
    applyCamera();

    particles.rotation.y = t * 0.015;

    for (const [id, robot] of robots) {
      const a = robot.agent;
      const status = a.status;
      robot.root.position.lerp(robot.target, 0.08);
      let wantYaw = 0;
      if (state.view !== "arena" && status !== "idle") {
        wantYaw = Math.atan2(camera.position.x - robot.root.position.x, camera.position.z - robot.root.position.z);
        wantYaw += state.view === "escritorio" ? -0.22 : 0;
      }
      let dyaw = wantYaw - robot.root.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      robot.root.rotation.y += dyaw * 0.08;

      const age = (now - robot.born) / 700;
      let appear = THREE.MathUtils.clamp(age, 0, 1);
      appear = 1 - Math.pow(1 - appear, 3);
      if (appear < 1) appear = appear * (1 + 0.18 * Math.sin(appear * Math.PI));
      let scale = appear;
      if (robot.leaving) {
        const k = 1 - THREE.MathUtils.clamp((now - robot.leaveAt) / 450, 0, 1);
        scale *= k;
        if (k <= 0) {
          disposeRobot(robot);
          robots.delete(id);
          continue;
        }
      }
      const base = a.role === "orchestrator" ? 1.16 : 1;
      robot.root.scale.setScalar(Math.max(0.001, scale * base));

      const working = status === "working";
      const idle = status === "idle";
      const waiting = status === "waiting" || status === "waiting_user";
      const done = status === "done";
      const bobSpeed = idle ? 0.7 : working ? 3.2 : 1.6;
      const bobAmp = idle ? 0.03 : working ? 0.12 : 0.06;
      const rest = idle ? -0.12 : 0.08;
      robot.floater.position.y = 0.62 + rest + Math.sin(t * bobSpeed + robot.phase) * bobAmp;

      robot.holo.rotation.z += dt * (working ? 3.4 : idle ? 0.25 : 0.8);
      robot.holo2.rotation.z -= dt * (working ? 2.2 : 0.4);

      if (working) {
        robot.armL.rotation.x = Math.sin(t * 6 + robot.phase) * 0.55;
        robot.armR.rotation.x = Math.cos(t * 6 + robot.phase) * 0.55;
        robot.armL.rotation.z = -0.55;
        robot.armR.rotation.z = 0.55;
      } else if (done) {
        robot.armL.rotation.z = -1.15;
        robot.armR.rotation.z = 1.15;
        robot.armL.rotation.x = 0;
        robot.armR.rotation.x = 0;
      } else {
        robot.armL.rotation.x *= 0.9;
        robot.armR.rotation.x *= 0.9;
        robot.armL.rotation.z = -0.28;
        robot.armR.rotation.z = 0.28;
      }

      if (waiting) {
        robot.head.rotation.z = Math.sin(t * 1.4 + robot.phase) * 0.18;
        robot.head.rotation.y = Math.sin(t * 0.8) * 0.12;
        const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 5 + robot.phase));
        robot.bulb.material.emissiveIntensity = blink * 2.2;
      } else if (idle) {
        const sleepTilt = 0.14 + Math.sin(t * 0.7 + robot.phase) * 0.04;
        robot.head.rotation.z += (sleepTilt - robot.head.rotation.z) * 0.08;
        robot.head.rotation.y = Math.sin(t * 0.35 + robot.phase) * 0.04;
        robot.bulb.material.emissiveIntensity = 0.25;
      } else {
        robot.head.rotation.z += (0 - robot.head.rotation.z) * 0.08;
        robot.head.rotation.y = Math.sin(t * 0.6 + robot.phase) * (working ? 0.15 : 0.05);
        robot.bulb.material.emissiveIntensity = done ? 1.3 : 1.6;
      }

      if (robot.zzzGroup) {
        robot.zzzGroup.visible = idle;
        if (idle) {
          for (let i = 0; i < robot.zzzSprites.length; i++) {
            const sp = robot.zzzSprites[i];
            const p = ((t * 0.42 + robot.phase * 0.17 + i / 3) % 1 + 1) % 1;
            sp.position.set(
              0.24 + p * 0.38 + Math.sin(p * Math.PI * 2 + i) * 0.08,
              2.05 + p * 1.15,
              0.12
            );
            const sz = 0.24 + p * 0.32;
            sp.scale.set(sz, sz, 1);
            sp.material.opacity = p < 0.18 ? (p / 0.18) * 0.92 : Math.max(0, (1 - p) * 1.12);
          }
        }
      }

      const blinkEye = idle ? 0.20 : 1;
      robot.eyeL.scale.y = blinkEye;
      robot.eyeR.scale.y = blinkEye;
      if (done) {
        robot.eyeL.scale.y = 0.72;
        robot.eyeR.scale.y = 0.72;
      }

      applyStatusLook(robot, status, t);
      applyAnger(robot, now);

      const dim = state.filters.size > 0 && !matchesStatus(status);
      robot.label.style.opacity = dim ? "0.28" : "";

      const x = (() => {
        projected.copy(robot.root.position);
        projected.y += a.role === "orchestrator" ? 3.85 : 3.45;
        projected.project(camera);
        return (projected.x * 0.5 + 0.5) * window.innerWidth;
      })();
      projected.copy(robot.root.position);
      projected.y += a.role === "orchestrator" ? 3.85 : 3.45;
      projected.project(camera);
      const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
      const behind = projected.z > 1;
      robot.label.style.display = behind ? "none" : "block";
      const headerBottom = 156;
      const labelH = robot.label.offsetHeight || 52;
      const meta = layoutInfo && layoutInfo.meta ? layoutInfo.meta.get(id) : null;
      let below = false;
      if (state.view === "escritorio" && meta && !meta.podium && meta.row === 0) below = true;
      if (state.view === "parede" && meta && !meta.podium && meta.index % 2 === 1) below = true;
      if (state.view === "podio" && meta && meta.count > 4 && meta.slot % 2 === 1) below = true;
      if (!below && y - labelH < headerBottom) below = true;
      if (below) {
        projected.copy(robot.root.position);
        projected.y -= 0.05;
        projected.z += state.view === "escritorio" ? 2.35 : state.view === "podio" ? 2.6 : 1.35;
        projected.project(camera);
        const yBelow = (-projected.y * 0.5 + 0.5) * window.innerHeight + 6;
        robot.label.style.transform = "translate(-50%, 0)";
        robot.label.style.left = x + "px";
        robot.label.style.top = yBelow + "px";
        robot.labelBelow = true;
        robot.labelY = yBelow + labelH / 2;
      } else {
        robot.label.style.transform = "";
        robot.label.style.left = x + "px";
        robot.label.style.top = y + "px";
        robot.labelBelow = false;
        robot.labelY = y - labelH / 2;
      }
      robot.labelX = x;
      robot.labelVisible = !behind;
    }


    updateScenery(dt, t);
    updateBeams(t);
    separateLabels();
    renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyCamera();
  });

  window.MonitorScene = {
    sync,
    frameAll,
    focusAgent,
    resetCamera,
    setViewMode,
    highlightFilter() {},
    markSelected() {},
    pickAgent: pickAgentAt,
    robotAnchor,
    setAngry,
    robots,
  };

  state.webgl = true;
  frameAll(false);
  animate();
  if (state.agents.length) sync(state.agents);
  setTimeout(() => frameAll(true), 200);
}

// Nome antigo mantido como alias.
export const createScene = createMonitorScene;
