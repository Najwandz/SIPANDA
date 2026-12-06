// ============================================================
// 1. THREE.JS 3D INTERACTIVE DIGITAL TWIN — SIPANDA v2.0
// ============================================================
let scene, camera, renderer, clock;
let autoOrbit = true;

// Camera spherical coordinates for smooth drag, zoom, and auto-orbit
let camTheta = 0.6;      // Horizontal rotation angle
let camPhi = 0.92;       // Vertical elevation angle
let camRadius = 28;      // Zoom distance
let targetTheta = 0.6;
let targetPhi = 0.92;
let targetRadius = 28;
let isDragging = false;
let prevMouseX = 0, prevMouseY = 0;

// 3D Object Maps
const slotMeshes = {};
const slotCoords = {};
const slotRings = {};
const vehicleMeshes = {};
const vehicleAnimState = {}; // { slotId: { mode: 'idle'|'entering'|'exiting', progress: 0..1 } }
let latestSlotsData = {};

// Animated Environment Props
let entryBarrierArm = null;
let exitBarrierArm = null;
let entryGateTimer = 0;
let exitGateTimer = 0;
let particleSystem = null;

// Raycaster for clicking & hovering 3D vehicles
const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();

function init3DScene() {
    const canvas = document.getElementById('bg-3d-canvas');
    clock = new THREE.Clock();
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060a14, 0.017);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 1000);
    updateCameraPosition();

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;

    // --- LIGHTING ---
    const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.95);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    dirLight.position.set(18, 28, 16);
    scene.add(dirLight);

    const rimLight = new THREE.PointLight(0x818cf8, 1.8, 55);
    rimLight.position.set(-18, 14, -14);
    scene.add(rimLight);

    const warmLight = new THREE.PointLight(0x34d399, 1.1, 45);
    warmLight.position.set(0, 12, 16);
    scene.add(warmLight);

    // --- FLOOR & ROADS ---
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(54, 40),
        new THREE.MeshStandardMaterial({ color: 0x0b1222, roughness: 0.45, metalness: 0.55 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(54, 27, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.02;
    scene.add(gridHelper);

    // Main Drive Lane (Jalan Masuk/Keluar di bagian depan)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(48, 5.2), roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.set(0, 0.03, 13.5);
    scene.add(mainRoad);

    // Road Dashed Lines
    for (let x = -20; x <= 20; x += 4) {
        const dash = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 0.18),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(x, 0.04, 13.5);
        scene.add(dash);
    }

    // --- ENTRANCE & EXIT GATES (PALANG PINTU OTOMATIS) ---
    entryBarrierArm = buildBarrierGate(-15, 13.5, 0x10b981);
    exitBarrierArm = buildBarrierGate(15, 13.5, 0xef4444);

    // --- 20 SMART PARKING SLOTS (4 Rows x 5 Cols) ---
    const slotIds = [
        "M-01","M-02","M-03","M-04","M-05","M-06",
        "C-01","C-02","C-03","C-04","C-05","C-06",
        "EV-01","EV-02","EV-03","EV-04",
        "T-01","T-02","T-03","T-04"
    ];

    slotIds.forEach((id, idx) => {
        const row = Math.floor(idx / 5);
        const col = idx % 5;
        const x = (col - 2) * 5.2;
        const z = (row - 1.7) * 5.4;
        slotCoords[id] = { x, z };

        // Slot Pad
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x10b981,
            emissive: 0x059669,
            emissiveIntensity: 0.35,
            roughness: 0.3
        });
        const pad = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 4.1), padMat);
        pad.position.set(x, 0.07, z);
        pad.userData = { slotId: id };
        scene.add(pad);
        slotMeshes[id] = pad;

        // Animated Hologram Beacon Ring above each slot
        const ringGeo = new THREE.RingGeometry(1.4, 1.65, 24);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x10b981,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.16, z);
        scene.add(ring);
        slotRings[id] = ring;

        // 3D Vehicle Model
        const carGroup = create3DVehicleModel(id);
        carGroup.position.set(x, 0.14, z);
        carGroup.visible = false;
        scene.add(carGroup);
        vehicleMeshes[id] = carGroup;
    });

    // --- AMBIENT FLOATING ENERGY PARTICLES ---
    const pCount = 140;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 46;
        pPos[i * 3 + 1] = Math.random() * 12 + 0.5;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.22,
        transparent: true,
        opacity: 0.65
    });
    particleSystem = new THREE.Points(pGeo, pMat);
    scene.add(particleSystem);

    setupCanvasInteraction(canvas);

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animate3D();
}

function buildBarrierGate(x, z, lampColor) {
    const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.8, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    );
    post.position.set(x, 0.9, z - 2.3);
    scene.add(post);

    const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 12, 12),
        new THREE.MeshBasicMaterial({ color: lampColor })
    );
    lamp.position.set(x, 1.95, z - 2.3);
    scene.add(lamp);

    const pivot = new THREE.Group();
    pivot.position.set(x, 1.4, z - 2.3);
    const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 4.4),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: lampColor, emissiveIntensity: 0.25 })
    );
    arm.position.set(0, 0, 2.2);
    pivot.add(arm);
    scene.add(pivot);
    return pivot;
}

function create3DVehicleModel(slotId) {
    const group = new THREE.Group();
    let bodyColor = 0x38bdf8;
    let width = 1.85, height = 0.85, length = 3.3;

    if (slotId.startsWith("M-")) {
        bodyColor = 0xf59e0b;
        width = 0.75; height = 0.88; length = 1.95;
    } else if (slotId.startsWith("EV-")) {
        bodyColor = 0x34d399;
    } else if (slotId.startsWith("T-")) {
        bodyColor = 0xf43f5e;
        width = 2.15; height = 1.48; length = 3.65;
    }

    // Chassis
    const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, length),
        new THREE.MeshStandardMaterial({ color: bodyColor, metalness: 0.55, roughness: 0.25 })
    );
    chassis.position.y = height / 2 + 0.22;
    chassis.userData = { slotId };
    group.add(chassis);

    // Cabin / Windshield
    const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.82, height * 0.62, length * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.1 })
    );
    cabin.position.y = height + 0.34;
    cabin.position.z = -0.1;
    cabin.userData = { slotId };
    group.add(cabin);

    // Glowing Headlights
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const leftLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), lightMat);
    leftLight.position.set(-width * 0.32, 0.52, length / 2 + 0.02);
    group.add(leftLight);

    const rightLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), lightMat);
    rightLight.position.set(width * 0.32, 0.52, length / 2 + 0.02);
    group.add(rightLight);

    // 4 Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 14);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
    const wheelPositions = [
        [-width / 2, 0.28, length * 0.3],
        [width / 2, 0.28, length * 0.3],
        [-width / 2, 0.28, -length * 0.3],
        [width / 2, 0.28, -length * 0.3]
    ];
    wheelPositions.forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, wy, wz);
        group.add(w);
    });

    group.userData = { slotId };
    return group;
}

let cameraPanX = 0;
let cameraPanZ = 0;

function setupCanvasInteraction(canvas) {
    setupTouchCamera(document.querySelector('.scene-touch-area'));
    // Mouse Drag to Rotate 360°
    canvas.addEventListener('mousedown', (e) => {
        isDragging = true;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
        isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
        // Hover raycasting tooltip
        mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
        checkHover3D(e.clientX, e.clientY);

        if (!isDragging) return;
        const dx = e.clientX - prevMouseX;
        const dy = e.clientY - prevMouseY;
        prevMouseX = e.clientX;
        prevMouseY = e.clientY;

        targetTheta -= dx * 0.007;
        targetPhi = Math.max(0.28, Math.min(1.42, targetPhi - dy * 0.006));
    });

    // Mouse Wheel to Zoom
    canvas.addEventListener('wheel', (e) => {
        targetRadius = Math.max(12, Math.min(44, targetRadius + e.deltaY * 0.02));
    }, { passive: true });

    // Click on 3D Vehicle to auto-fill Check-Out License Plate
    canvas.addEventListener('click', selectVehicleAt);
}

function selectVehicleAt(event) {
    mouseNDC.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouseNDC.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouseNDC, camera);
    const interactables = Object.values(vehicleMeshes).filter(v => v.visible);
    const hits = raycaster.intersectObjects(interactables, true);
    if (hits.length > 0) {
        const slotId = hits[0].object.userData.slotId;
        const slotInfo = latestSlotsData[slotId];
        if (slotInfo && slotInfo.occupied) {
            const outInput = document.getElementById('out-plate');
            if (outInput) {
                outInput.value = slotInfo.plate;
                showAlert(`Kendaraan 3D ${slotInfo.plate} (${slotId}) dipilih untuk Check-Out!`, false);
            }
        }
    }
}

function setupTouchCamera(area) {
    const pointers = new Map();
    let moved = false;

    area.addEventListener('pointerdown', (event) => {
        if (event.pointerType !== 'touch' || pointers.size >= 2) return;
        moved = pointers.size > 0;
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        area.setPointerCapture(event.pointerId);
    });

    area.addEventListener('pointermove', (event) => {
        const previous = pointers.get(event.pointerId);
        if (!previous) return;
        const dx = event.clientX - previous.x;
        const dy = event.clientY - previous.y;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        if (autoOrbit) toggleCameraOrbit();
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (pointers.size === 1) {
            targetTheta -= dx * 0.007;
            targetPhi = Math.max(0.28, Math.min(1.42, targetPhi - dy * 0.006));
            return;
        }

        const other = [...pointers].find(([id]) => id !== event.pointerId)[1];
        const oldDistance = Math.hypot(previous.x - other.x, previous.y - other.y);
        const newDistance = Math.hypot(event.clientX - other.x, event.clientY - other.y);
        if (newDistance > 8 && oldDistance > 8) {
            targetRadius = Math.max(12, Math.min(44, targetRadius * oldDistance / newDistance));
        }
        const scale = targetRadius / window.innerHeight;
        const sin = Math.sin(camTheta);
        const cos = Math.cos(camTheta);
        cameraPanX = Math.max(-25, Math.min(25, cameraPanX + (-dx * cos + dy * sin) * scale));
        cameraPanZ = Math.max(-20, Math.min(20, cameraPanZ + (dx * sin + dy * cos) * scale));
    });

    area.addEventListener('pointerup', (event) => {
        if (!pointers.delete(event.pointerId)) return;
        if (!moved) selectVehicleAt(event);
    });
    for (const eventName of ['pointercancel', 'lostpointercapture']) {
        area.addEventListener(eventName, (event) => pointers.delete(event.pointerId));
    }
}

function checkHover3D(clientX, clientY) {
    const tooltip = document.getElementById('tooltip-3d');
    if (!tooltip) return;

    raycaster.setFromCamera(mouseNDC, camera);
    const interactables = Object.values(vehicleMeshes).filter(v => v.visible);
    const hits = raycaster.intersectObjects(interactables, true);

    if (hits.length > 0) {
        const slotId = hits[0].object.userData.slotId;
        const info = latestSlotsData[slotId];
        if (info && info.occupied) {
            tooltip.innerHTML = `<strong>${info.plate}</strong> (${info.slotId})<br><small>${info.owner} • ${info.allowedType}</small>`;
            tooltip.style.left = clientX + 'px';
            tooltip.style.top = clientY + 'px';
            tooltip.classList.remove('hidden');
            return;
        }
    }
    tooltip.classList.add('hidden');
}

function updateCameraPosition() {
    camera.position.x = cameraPanX + camRadius * Math.sin(camPhi) * Math.sin(camTheta);
    camera.position.y = camRadius * Math.cos(camPhi);
    camera.position.z = cameraPanZ + camRadius * Math.sin(camPhi) * Math.cos(camTheta);
    camera.lookAt(cameraPanX, 0.5, 1.5 + cameraPanZ);
}

function animate3D() {
    requestAnimationFrame(animate3D);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    // 1. Continuous Smooth Auto-Orbit (if enabled & not dragging)
    if (autoOrbit && !isDragging) {
        targetTheta += dt * 0.22;
    }

    // Smooth camera damping
    camTheta += (targetTheta - camTheta) * 0.08;
    camPhi += (targetPhi - camPhi) * 0.08;
    camRadius += (targetRadius - camRadius) * 0.08;
    updateCameraPosition();

    // 2. Pulsing Hologram Slot Rings
    Object.entries(slotRings).forEach(([id, ring], idx) => {
        const pulse = 1 + Math.sin(elapsed * 3.0 + idx * 0.4) * 0.07;
        ring.scale.set(pulse, pulse, 1);
    });

    // 3. Floating Energy Particles
    if (particleSystem) {
        particleSystem.rotation.y += dt * 0.04;
        const pos = particleSystem.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            let y = pos.getY(i) + dt * 0.55;
            if (y > 13) y = 0.5;
            pos.setY(i, y);
        }
        pos.needsUpdate = true;
    }

    // 4. Barrier Gate Arm Animation (Open & Close)
    if (entryBarrierArm) {
        if (entryGateTimer > 0) entryGateTimer -= dt;
        const targetAngle = entryGateTimer > 0 ? -1.35 : 0;
        entryBarrierArm.rotation.x += (targetAngle - entryBarrierArm.rotation.x) * 0.12;
    }
    if (exitBarrierArm) {
        if (exitGateTimer > 0) exitGateTimer -= dt;
        const targetAngle = exitGateTimer > 0 ? -1.35 : 0;
        exitBarrierArm.rotation.x += (targetAngle - exitBarrierArm.rotation.x) * 0.12;
    }

    // 5. Vehicle Drive-In & Drive-Out Animations
    Object.entries(vehicleAnimState).forEach(([slotId, anim]) => {
        const car = vehicleMeshes[slotId];
        const target = slotCoords[slotId];
        if (!car || !target) return;

        anim.progress = Math.min(1, anim.progress + dt * 0.65);
        const t = 1 - Math.pow(1 - anim.progress, 3); // Ease-out cubic

        if (anim.mode === 'entering') {
            car.visible = true;
            // Drive from Entrance Gate (-18, 13.5) -> Lane (target.x, 13.5) -> Slot (target.x, target.z)
            if (t < 0.45) {
                const p = t / 0.45;
                car.position.x = -18 + (target.x + 18) * p;
                car.position.z = 13.5;
                car.rotation.y = Math.PI / 2;
            } else {
                const p = (t - 0.45) / 0.55;
                car.position.x = target.x;
                car.position.z = 13.5 + (target.z - 13.5) * p;
                car.rotation.y = Math.PI;
            }
            if (anim.progress >= 1) {
                car.position.set(target.x, 0.14, target.z);
                car.rotation.y = 0;
                delete vehicleAnimState[slotId];
            }
        } else if (anim.mode === 'exiting') {
            // Back out from Slot -> Lane -> Exit Gate (+20, 13.5)
            if (t < 0.45) {
                const p = t / 0.45;
                car.position.x = target.x;
                car.position.z = target.z + (13.5 - target.z) * p;
                car.rotation.y = 0;
            } else {
                const p = (t - 0.45) / 0.55;
                car.position.x = target.x + (21 - target.x) * p;
                car.position.z = 13.5;
                car.rotation.y = Math.PI / 2;
            }
            if (anim.progress >= 1) {
                car.visible = false;
                car.position.set(target.x, 0.14, target.z);
                car.rotation.y = 0;
                delete vehicleAnimState[slotId];
            }
        }
    });

    renderer.render(scene, camera);
}

function toggleCameraOrbit() {
    autoOrbit = !autoOrbit;
    const btn = document.getElementById('btn-orbit');
    if (btn) {
        btn.textContent = autoOrbit ? 'Orbit: ON' : 'Orbit: OFF';
        btn.classList.toggle('active', autoOrbit);
    }
}

function setCameraPreset(preset) {
    cameraPanX = 0;
    cameraPanZ = 0;
    if (preset === 'iso') {
        targetTheta = 0.65;
        targetPhi = 0.92;
        targetRadius = 28;
    } else if (preset === 'top') {
        targetTheta = 0;
        targetPhi = 0.28;
        targetRadius = 31;
    } else if (preset === 'gate') {
        targetTheta = -0.35;
        targetPhi = 1.18;
        targetRadius = 22;
    }
}

function sync3DWithBackend(slots, animatedSlotId = null, animAction = null) {
    slots.forEach(slot => {
        latestSlotsData[slot.slotId] = slot;
        const pad = slotMeshes[slot.slotId];
        const ring = slotRings[slot.slotId];
        const car = vehicleMeshes[slot.slotId];
        if (!pad || !car) return;

        if (slot.occupied) {
            pad.material.color.setHex(0xef4444);
            pad.material.emissive.setHex(0xb91c1c);
            ring.material.color.setHex(0xef4444);

            if (animatedSlotId === slot.slotId && animAction === 'entering') {
                entryGateTimer = 2.6;
                vehicleAnimState[slot.slotId] = { mode: 'entering', progress: 0 };
            } else if (!vehicleAnimState[slot.slotId]) {
                car.visible = true;
                car.position.set(slotCoords[slot.slotId].x, 0.14, slotCoords[slot.slotId].z);
                car.rotation.y = 0;
            }
        } else {
            pad.material.color.setHex(0x10b981);
            pad.material.emissive.setHex(0x059669);
            ring.material.color.setHex(0x10b981);

            if (animatedSlotId === slot.slotId && animAction === 'exiting') {
                exitGateTimer = 2.6;
                vehicleAnimState[slot.slotId] = { mode: 'exiting', progress: 0 };
            } else if (!vehicleAnimState[slot.slotId]) {
                car.visible = false;
            }
        }
    });
}

// ============================================================
// 2. NAVIGASI & OTENTIKASI AKUN
// ============================================================
function toggleSceneMenu() {
    const button = document.getElementById('scene-menu-toggle');
    const isOpen = button.getAttribute('aria-expanded') === 'true';
    button.setAttribute('aria-expanded', String(!isOpen));
}

function navigateTo(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(viewId).classList.add('active');
    document.getElementById('scene-menu-toggle').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
    if (viewId === 'dashboard-view') {
        // Tetap aktifkan Auto-Orbit agar 3D di Dashboard bergerak elegan!
        autoOrbit = true;
        targetPhi = 0.92;
        targetRadius = 29;
        const btn = document.getElementById('btn-orbit');
        if (btn) {
            btn.textContent = 'Orbit: ON';
            btn.classList.add('active');
        }
        fetchDashboardState();
    } else {
        autoOrbit = true;
        targetRadius = 26;
    }
}

function fillLogin(u, p) {
    document.getElementById('username').value = u;
    document.getElementById('password').value = p;
}

async function handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errBox = document.getElementById('login-error');

    const body = new URLSearchParams({ username, password });
    const res = await fetch('/api/login', { method: 'POST', body });
    const data = await res.json();

    if (data.success) {
        errBox.classList.add('hidden');
        document.getElementById('user-greeting').textContent = `Petugas: ${data.fullName} (${data.role})`;
        navigateTo('dashboard-view');
    } else {
        errBox.textContent = data.message;
        errBox.classList.remove('hidden');
    }
}

function logout() {
    navigateTo('welcome-view');
}

// ============================================================
// 3. OPERASIONAL PARKIR & API JAVA
// ============================================================
async function fetchDashboardState(animatedSlotId = null, animAction = null) {
    const res = await fetch('/api/status');
    const data = await res.json();

    document.getElementById('kpi-available').textContent = `${data.availableSlots} / ${data.totalSlots}`;
    document.getElementById('kpi-occupied').textContent = data.occupiedSlots;
    document.getElementById('kpi-revenue').textContent = `Rp ${data.totalRevenue.toLocaleString('id-ID')}`;

    // Render Slot Pills
    const badgeContainer = document.getElementById('slot-badges');
    badgeContainer.innerHTML = '';
    data.slots.forEach(s => {
        const div = document.createElement('div');
        div.className = `slot-pill ${s.occupied ? 'occupied' : ''}`;
        div.textContent = s.occupied ? `${s.slotId} (${s.plate})` : `${s.slotId}`;
        div.onclick = () => {
            if (s.occupied) {
                document.getElementById('out-plate').value = s.plate;
            }
        };
        badgeContainer.appendChild(div);
    });

    // Render Ticket History
    const ticketList = document.getElementById('ticket-list');
    ticketList.innerHTML = '';
    data.tickets.forEach(t => {
        const card = document.createElement('div');
        card.className = 'ticket-card';
        card.innerHTML = `
            <div class="ticket-top">
                <strong>${t.licensePlate} (${t.slotId})</strong>
                <span class="status-badge ${t.status === 'ACTIVE' ? 'status-active' : 'status-paid'}">${t.status}</span>
            </div>
            <div>Jenis: ${t.vehicleType} • Masuk: ${t.entryTime.split(' ')[1]}</div>
            ${t.status === 'PAID'
                ? `<div style="margin-top:4px;color:#34d399;font-weight:700;">Durasi: ${t.durationHours} Jam • Tarif: Rp ${t.totalFee.toLocaleString('id-ID')}</div>`
                : `<div style="margin-top:4px;color:#94a3b8;">Tiket: ${t.ticketId} (Sedang Parkir)</div>`
            }
        `;
        ticketList.appendChild(card);
    });

    sync3DWithBackend(data.slots, animatedSlotId, animAction);
}

function showAlert(message, isFullWarning = false) {
    const box = document.getElementById('alert-box');
    box.textContent = message;
    box.className = `alert-toast ${isFullWarning ? 'full-warning' : ''}`;
    box.classList.remove('hidden');
    setTimeout(() => box.classList.add('hidden'), 5000);
}

async function handleCheckIn(e) {
    e.preventDefault();
    const type = document.getElementById('in-type').value;
    const plate = document.getElementById('in-plate').value;
    const owner = document.getElementById('in-owner').value;

    const body = new URLSearchParams({ type, plate, owner });
    const res = await fetch('/api/checkin', { method: 'POST', body });
    const data = await res.json();

    if (data.success) {
        showAlert(data.message, false);
        document.getElementById('in-plate').value = '';
        document.getElementById('in-owner').value = '';
        fetchDashboardState(data.ticket.slotId, 'entering');
    } else {
        showAlert(data.message, data.full === true);
    }
}

async function handleCheckOut(e) {
    e.preventDefault();
    const plate = document.getElementById('out-plate').value;
    const extraHours = document.getElementById('out-hours').value;

    const body = new URLSearchParams({ plate, extraHours });
    const res = await fetch('/api/checkout', { method: 'POST', body });
    const data = await res.json();

    if (data.success) {
        showAlert(data.message, false);
        document.getElementById('out-plate').value = '';
        fetchDashboardState(data.ticket.slotId, 'exiting');
    } else {
        showAlert(data.message, true);
    }
}

window.onload = init3DScene;
