const systems = {
  residential: {
    name: "Residential",
    building: "Isometric exterior sketch of a house with a pitched roof, front door, and side windows.",
    zones: [
      { name: "Living & lighting", devices: [["motion", "Motion + lux"], ["dimmer", "Scene dimmers"], ["keypad", "Scene keypad"]] },
      { name: "Climate & energy", devices: [["temperature", "Room temperature"], ["thermostat", "Thermostat"], ["meter", "Energy meter"]] },
      { name: "Utility & water", devices: [["leak", "Leak probes"], ["valve", "Shutoff valve"], ["valve-state", "Valve position"]] },
      { name: "Entry & hall", devices: [["door", "Door contact"], ["presence", "Presence"], ["hall", "Hall lights"]] },
    ],
    interfaces: "Zigbee · Z-Wave · Local IP",
    actions: "Scenes · Valves · Climate",
    workflows: [
      {
        title: "Arrival lighting",
        inputs: "An entry contact, hall presence sensor, and living-area lux sensor report state.",
        interface: "Z-Wave and Zigbee adapters normalize device events for the hub.",
        rules: "Confirm occupancy and low light. Honor an active scene hold or a recent keypad override.",
        results: "Apply the entry and living-area lighting scene. Check dimmer state and show any lights that missed the command.",
        fallback: "If a required sensor is stale, hold the current scene and flag the missing input. Local switches remain usable.",
        devices: ["door", "presence", "motion", "keypad", "dimmer", "hall"],
      },
      {
        title: "Water leak response",
        inputs: "Leak probes report moisture. The valve publishes its position separately.",
        interface: "Zigbee carries probe events. A compatible Z-Wave valve reports open or closed.",
        rules: "Recheck moisture. Notify the household and request closure when automatic shutoff is enabled.",
        results: "Record the affected zone and confirm valve position. Escalate if the close command is unconfirmed.",
        fallback: "A stale position is shown as unknown. Reopening the valve requires a manual decision.",
        devices: ["leak", "valve", "valve-state"],
      },
      {
        title: "Climate & energy",
        inputs: "Temperature, presence, and energy readings give the hub context for the current load.",
        interface: "A mesh adapter receives room readings. Local IP integrations report meter and thermostat state.",
        rules: "Check occupancy, current demand, and the thermostat hold. Stay within configured comfort limits.",
        results: "Request an eligible setpoint change and show the thermostat’s reported setting on the dashboard.",
        fallback: "If the readings are stale or the hub is unavailable, the thermostat keeps its equipment-level schedule.",
        devices: ["temperature", "presence", "meter", "thermostat"],
      },
    ],
  },
  commercial: {
    name: "Commercial",
    building: "Isometric exterior sketch of a commercial facility with a loading bay, office entrance, and rooftop equipment.",
    zones: [
      { name: "Production bay", devices: [["vibration", "Motor vibration"], ["run", "PLC run state"], ["motor-temp", "Motor temperature"]] },
      { name: "Mechanical room", devices: [["air", "Zone CO₂"], ["occupancy", "Occupancy"], ["bas", "BAS setpoint"]] },
      { name: "Cold storage", devices: [["cooler-temp", "Cooler temperature"], ["defrost", "Defrost status"], ["cooler-door", "Door contact"]] },
      { name: "Lobby & access", devices: [["entry", "Entry contact"], ["badge", "Badge event"], ["panel", "Access panel"]] },
    ],
    interfaces: "Access API · MQTT · Modbus · BACnet",
    actions: "Alerts · Work orders · BAS requests",
    workflows: [
      {
        title: "After-hours access",
        inputs: "The entry contact, badge reader, and access panel report door state and access events.",
        interface: "A read-only access API forwards event timestamps and door identifiers.",
        rules: "Compare the opening with the schedule and a matching credential event. Ignore duplicates and route unexpected entries.",
        results: "Log the event, notify the on-call team with the door and time, and track acknowledgment.",
        fallback: "If the feed drops, mark monitoring unavailable. The access panel continues enforcing its own policy.",
        devices: ["entry", "badge", "panel"],
      },
      {
        title: "Equipment condition",
        inputs: "Motor vibration and temperature trends arrive alongside the PLC’s run state.",
        interface: "A read-only edge gateway publishes equipment telemetry over MQTT.",
        rules: "Evaluate sustained anomalies while the motor is running. Route by severity and combine repeat reports for the same event.",
        results: "Create an inspection task with operating data or page on-call maintenance for a critical alert.",
        fallback: "Raise a telemetry fault when readings expire. The PLC retains control of the machine and its protections.",
        devices: ["vibration", "run", "motor-temp"],
      },
      {
        title: "Cold-storage exception",
        inputs: "Cooler temperature, defrost status, and door state are logged as separate inputs.",
        interface: "An isolated gateway reads Modbus RTU devices and publishes timestamped readings.",
        rules: "Check how long the temperature has been high. Consider door activity and recheck after a scheduled defrost.",
        results: "Send a location-specific alert with the trend and escalate if it stays unacknowledged.",
        fallback: "Show stale readings as unavailable. The refrigeration controller maintains its own settings.",
        devices: ["cooler-temp", "defrost", "cooler-door"],
      },
      {
        title: "Occupied-zone ventilation",
        inputs: "Zone CO₂, occupancy, and the current building automation system (BAS) setpoint provide feedback.",
        interface: "A BACnet/IP integration exchanges permitted monitoring and request points with the BAS.",
        rules: "Check operating hours and occupied-zone demand. Honor the BAS limits and operator overrides.",
        results: "Request an approved ventilation mode and verify the mode reported by the BAS.",
        fallback: "If the hub or connection is unavailable, the BAS continues local control.",
        devices: ["air", "occupancy", "bas"],
      },
    ],
  },
};

const artPalette = {
  residential: { line: "#4c5380", edge: "#8383ad", front: "#eeeefa", side: "#d8dcf1", roof: "#d6def4", cap: "#f3f5fb", highlight: "#5340c8", tint: "#eee9ff" },
  commercial: { line: "#3a596d", edge: "#778f9d", front: "#edf5f6", side: "#cbdfe6", roof: "#e5f2f5", cap: "#f8fbfc", highlight: "#076c77", tint: "#e1f2f2" },
};

const planLayouts = {
  residential: {
    topSplit: 281,
    bottomSplit: 253,
    fixtures: [
      [[0, 0, 44, 19], [3, 3, 38, 9], [9, 27, 26, 13]],
      [[9, 0, 30, 38], [13, 4, 22, 11], [13, 23, 22, 11]],
      [[0, 0, 20, 36], [25, 0, 20, 26]],
      [[7, 0, 34, 15], [10, 23, 28, 13]],
    ],
  },
  commercial: {
    topSplit: 313,
    bottomSplit: 265,
    loadingDoor: true,
    fixtures: [
      [[0, 0, 45, 15], [0, 21, 45, 15], [5, 3, 15, 9], [27, 24, 13, 9]],
      [[2, 0, 18, 34], [24, 0, 18, 34], [5, 5, 12, 23], [27, 5, 12, 23]],
      [[1, 0, 11, 38], [18, 0, 11, 38], [35, 0, 11, 38]],
      [[0, 0, 44, 12], [32, 12, 12, 22], [3, 21, 18, 13]],
    ],
  },
};

function drawingContext(canvas, logicalWidth, logicalHeight) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return null;

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext("2d");
  if (!context) return null;

  const scale = Math.min(width / logicalWidth, height / logicalHeight);
  context.scale(ratio, ratio);
  context.translate((width - logicalWidth * scale) / 2, (height - logicalHeight * scale) / 2);
  context.scale(scale, scale);
  context.lineJoin = "round";
  context.lineCap = "round";
  return { context, scale };
}

function strokePath(context, [first, ...rest], { stroke = "#516079", fill, weight = 1.3 } = {}) {
  context.beginPath();
  context.moveTo(...first);
  for (const point of rest) context.lineTo(...point);
  if (fill) {
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }
  context.strokeStyle = stroke;
  context.lineWidth = weight;
  context.stroke();
}

function drawBuilding(canvas, key) {
  const frame = drawingContext(canvas, 468, 291);
  if (!frame) return;
  const { context } = frame;
  const colors = artPalette[key];
  const residential = key === "residential";
  const width = residential ? 232 : 270;
  const depth = residential ? 151 : 158;
  const wall = residential ? 78 : 82;
  const left = (468 - (width - depth) * .869) / 2;
  const origin = residential ? 110 : 94;

  function face(vertices, fill, stroke = colors.line, weight = 1.5) {
    const points = vertices.map(([x, y, z]) => [left + (x - y) * .869, origin + (x + y) * .397 - z]);
    strokePath(context, points, { stroke, fill, weight });
  }

  function box(x, y, z, w, d, h, top = colors.cap) {
    face([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], colors.front);
    face([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], colors.side);
    face([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top);
  }

  face([[-9, -8, -5], [width + 9, -8, -5], [width + 9, depth + 11, -5], [-9, depth + 11, -5]], "#b6c3df35", "#a5aed080", 1);

  if (residential) {
    const ridge = depth / 2;
    face([[0, depth, 0], [width, depth, 0], [width, depth, wall], [0, depth, wall]], colors.front);
    face([[width, 0, 0], [width, depth, 0], [width, depth, wall], [width, ridge, 126], [width, 0, wall]], colors.side);
    face([[-7, 0, wall], [width + 7, 0, wall], [width + 7, ridge, 126], [-7, ridge, 126]], "#e4eaf8");
    face([[-7, ridge, 126], [width + 7, ridge, 126], [width + 7, depth + 7, wall - 4], [-7, depth + 7, wall - 4]], colors.roof);
    face([[-7, depth + 7, wall - 4], [width + 7, depth + 7, wall - 4], [width + 7, depth + 7, wall - 7], [-7, depth + 7, wall - 7]], colors.cap);
    for (const x of [25, 155]) {
      face([[x, depth, 28], [x + 47, depth, 28], [x + 47, depth, 61], [x, depth, 61]], "#fbfdff");
      face([[x + 23.5, depth, 28], [x + 23.5, depth, 61]], null, colors.edge, 1);
      face([[x, depth, 44.5], [x + 47, depth, 44.5]], null, colors.edge, 1);
    }
    face([[93, depth, 0], [124, depth, 0], [124, depth, 58], [93, depth, 58]], "#b9c8e8");
    face([[98, depth, 9], [119, depth, 9], [119, depth, 50], [98, depth, 50]], "#dfe7f8", colors.edge, 1);
    face([[115, depth, 26], [119, depth, 26]], null, colors.line, 1.4);
    face([[86, depth, 0], [131, depth, 0], [131, depth + 9, 0], [86, depth + 9, 0]], colors.cap);
    for (const y of [28, 87]) {
      face([[width, y, 29], [width, y + 35, 29], [width, y + 35, 59], [width, y, 59]], "#fafcff");
      face([[width, y + 17.5, 29], [width, y + 17.5, 59]], null, colors.edge, 1);
    }
    face([[width, 64, 86], [width, 88, 86], [width, 88, 99], [width, 64, 99]], colors.cap);
    for (const z of [90, 94]) face([[width, 68, z], [width, 84, z]], null, colors.edge, .8);
    return;
  }

  box(0, 0, 0, width, depth, wall, colors.roof);
  box(0, depth - 3, wall, width, 3, 5);
  box(width - 3, 0, wall, 3, depth - 3, 5);
  box(48, 54, wall, 43, 39, 12);
  box(133, 38, wall, 60, 35, 12);
  for (const x of [51, 72, 136, 158, 177]) {
    face([[x, 59, 94], [x, 69, 94]], null, colors.edge, 1);
  }
  for (const x of [25, 89, 153]) {
    face([[x, depth, 4], [x + 46, depth, 4], [x + 46, depth, 59], [x, depth, 59]], "#dce7ec");
    for (const z of [15, 24, 33, 42, 51]) face([[x + 3, depth, z], [x + 43, depth, z]], null, colors.edge, .9);
  }
  face([[220, depth, 0], [246, depth, 0], [246, depth, 54], [220, depth, 54]], "#adc7d5");
  face([[225, depth, 10], [241, depth, 10], [241, depth, 46], [225, depth, 46]], "#e8f5f6", colors.edge, .9);
  const glazing = [[width, 23, 30], [width, 125, 30], [width, 125, 59], [width, 23, 59]];
  face(glazing, "#f2fbfb");
  for (const y of [48, 74, 100]) face([[width, y, 30], [width, y, 59]], null, colors.edge, 1);
}

function drawPlan(canvas, key, selectedDevices = []) {
  const frame = drawingContext(canvas, 536, 303);
  if (!frame) return;
  const { context, scale } = frame;
  const colors = artPalette[key];
  const zones = systems[key].zones;
  const { topSplit, bottomSplit, loadingDoor, fixtures } = planLayouts[key];
  const zonesOnPlan = [[22, 22, topSplit], [topSplit, 22, 514], [22, 169, bottomSplit], [bottomSplit, 169, 514]];
  const activeDevices = new Set(selectedDevices);

  function line(points, stroke, weight) {
    strokePath(context, points, { stroke, weight });
  }

  context.fillStyle = "#e9edf6";
  context.fillRect(22, 22, 492, 259);

  zones.forEach((zone, index) => {
    const [x, y, right] = zonesOnPlan[index];
    const active = zone.devices.some(([id]) => activeDevices.has(id));
    context.fillStyle = active ? colors.tint : "#fcfdff";
    context.fillRect(x, y, right - x, 112);

    context.fillStyle = "#dbe4f068";
    context.strokeStyle = "#a4b1c6";
    context.lineWidth = .85;
    for (const [left, top, w, h] of fixtures[index]) {
      context.fillRect(right - 60 + left, y + 38 + top, w, h);
      context.strokeRect(right - 60 + left, y + 38 + top, w, h);
    }

    context.fillStyle = "#223047";
    context.font = `700 ${Math.max(15, 10.5 / scale)}px system-ui, sans-serif`;
    context.fillText(zone.name, x + 14, y + 24, 210);
    context.font = `500 ${Math.max(14, 10.3 / scale)}px system-ui, sans-serif`;

    zone.devices.forEach(([id, name], deviceIndex) => {
      const top = y + 44 + deviceIndex * 21;
      const highlighted = activeDevices.has(id);
      context.fillStyle = highlighted ? colors.highlight : "#fff";
      context.strokeStyle = highlighted ? colors.highlight : "#717f9d";
      context.lineWidth = 1.2;
      context.fillRect(x + 14, top - 9, 9, 9);
      context.strokeRect(x + 14, top - 9, 9, 9);
      context.fillStyle = highlighted ? colors.highlight : "#4b5d76";
      context.fillText(name, x + 30, top, right - x - 92);
    });
  });

  const boundaries = [
    [[514, 136], [514, 22], [loadingDoor ? 176 : 22, 22]],
    [[loadingDoor ? 89 : 22, 22], [22, 22], [22, 281], [514, 281], [514, 164]],
    [[topSplit, 22], [topSplit, 134]], [[bottomSplit, 169], [bottomSplit, 281]],
    [[22, 134], [topSplit - 52, 134]], [[topSplit - 27, 134], [465, 134]], [[490, 134], [514, 134]],
    [[22, 169], [bottomSplit - 52, 169]], [[bottomSplit - 27, 169], [465, 169]], [[490, 169], [514, 169]],
  ];
  for (const points of boundaries) line(points, colors.line, 2.5);
  if (loadingDoor) {
    line([[89, 22], [176, 22]], colors.edge, .9);
    line([[89, 26], [176, 26]], colors.edge, .9);
  }

  for (const [x, y, radius, closed, open] of [
    [topSplit - 27, 134, 25, 1, 1.5], [490, 134, 25, 1, 1.5],
    [bottomSplit - 27, 169, 25, 1, .5], [490, 169, 25, 1, .5],
    [514, 164, 28, 1.5, 1],
  ]) {
    const angle = open * Math.PI;
    line([[x, y], [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]], colors.edge, 1.1);
    context.beginPath();
    context.arc(x, y, radius, Math.min(closed, open) * Math.PI, Math.max(closed, open) * Math.PI);
    context.stroke();
  }

  context.fillStyle = "#566783";
  context.font = `650 ${Math.max(11, 8.8 / scale)}px monospace`;
  context.textAlign = "center";
  context.fillText(key === "residential" ? "HALLWAY" : "SERVICE CORRIDOR", 268, 155);
}

function workflowMarkup(system) {
  const tabs = system.workflows.map((flow, index) =>
    `<button type="button" data-workflow="${index}" aria-pressed="${index === 0}">${flow.title}</button>`).join("");
  return `<h3>Trace a workflow</h3>
    <div class="workflow-choices" role="group" aria-label="Automation workflow">${tabs}</div>
    <div class="workflow-trace" aria-live="polite"></div>`;
}

function traceMarkup(flow) {
  return `<ol class="network-trace">
    <li><span>Device events</span><p>${flow.inputs}</p></li>
    <li><span>Integration layer</span><p>${flow.interface}</p></li>
    <li class="hub-step"><span>Virtual hub · rules and state</span><p>${flow.rules}</p></li>
    <li><span>Actions and feedback</span><p>${flow.results}</p></li>
  </ol><div class="network-fallback"><strong>When a connection fails</strong><p>${flow.fallback}</p></div>`;
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function setupDiagram(figure) {
  const exterior = figure.querySelector("[data-exterior]");
  const plan = figure.querySelector("[data-plan]");
  const panel = figure.closest(".system-layout")?.querySelector("[data-workflow-panel]");
  const welcome = document.querySelector(".welcome-modal");
  let key = figure.dataset.systemDiagram;
  let selected = 0;
  let inView = false;
  let shouldReveal = true;
  let timer;

  function setScene(scene, autoReveal = false) {
    clearTimeout(timer);
    shouldReveal = autoReveal;
    figure.dataset.scene = scene;
    exterior.setAttribute("aria-hidden", String(scene !== "exterior"));
    plan.setAttribute("aria-hidden", String(scene !== "plan"));
    for (const button of figure.querySelectorAll("[data-scene-select]")) {
      button.setAttribute("aria-pressed", String(button.dataset.sceneSelect === scene));
    }
    scheduleReveal();
  }

  function scheduleReveal() {
    clearTimeout(timer);
    if (!shouldReveal || !inView || welcome?.open || document.hidden || reducedMotion.matches) return;
    timer = setTimeout(() => setScene("plan"), 2600);
  }

  function updatePlan() {
    const system = systems[key];
    const flow = panel ? system.workflows[selected] : null;
    const rooms = system.zones.map(zone => `${zone.name}: ${zone.devices.map(([, name]) => name).join(", ")}`).join(". ");
    plan.setAttribute("aria-label", `${system.name} equipment locations. ${rooms}.${flow ? ` Highlighted workflow: ${flow.title}.` : ""}`);
    drawPlan(plan, key, flow?.devices);
  }

  function selectWorkflow(index) {
    selected = index;
    for (const button of panel.querySelectorAll("[data-workflow]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.workflow) === index));
    }
    panel.querySelector(".workflow-trace").innerHTML = traceMarkup(systems[key].workflows[index]);
    updatePlan();
  }

  function renderProperty() {
    const system = systems[key];
    exterior.setAttribute("aria-label", system.building);
    figure.classList.toggle("residential", key === "residential");
    figure.classList.toggle("commercial", key === "commercial");
    figure.querySelector("[data-interfaces]").textContent = system.interfaces;
    figure.querySelector("[data-outputs]").textContent = system.actions;
    drawBuilding(exterior, key);
    updatePlan();
    for (const button of figure.querySelectorAll("[data-property]")) {
      button.setAttribute("aria-pressed", String(button.dataset.property === key));
    }
    setScene("exterior", true);
  }

  if (panel) {
    panel.innerHTML = workflowMarkup(systems[key]);
    selectWorkflow(0);
    panel.addEventListener("click", event => {
      const button = event.target.closest("button[data-workflow]");
      if (!button) return;
      selectWorkflow(Number(button.dataset.workflow));
      setScene("plan");
    });
  }

  figure.addEventListener("click", event => {
    const view = event.target.closest("button[data-scene-select]");
    if (view) {
      setScene(view.dataset.sceneSelect);
      return;
    }
    const property = event.target.closest("button[data-property]");
    if (property && property.dataset.property !== key) {
      key = property.dataset.property;
      renderProperty();
    }
  });

  const resize = new ResizeObserver(() => {
    drawBuilding(exterior, key);
    updatePlan();
  });
  resize.observe(figure.querySelector(".system-art"));

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .3;
      scheduleReveal();
    }, { threshold: .3 }).observe(figure.querySelector(".system-art"));
  } else {
    inView = true;
  }

  reducedMotion.addEventListener("change", scheduleReveal);
  document.addEventListener("visibilitychange", scheduleReveal);
  welcome?.addEventListener("close", scheduleReveal, { once: true });
  renderProperty();
}

document.querySelectorAll("[data-system-diagram]").forEach(setupDiagram);

const previews = document.querySelectorAll("[data-building-preview]");
const previewResize = new ResizeObserver(entries => {
  for (const { target } of entries) drawBuilding(target, target.dataset.buildingPreview);
});
previews.forEach(canvas => previewResize.observe(canvas));
