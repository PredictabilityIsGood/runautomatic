function showWelcome() {
  if (!("HTMLDialogElement" in window)) return;

  const welcomeKey = "automation:welcome-seen";
  let session;
  try {
    session = window.sessionStorage;
    if (session.getItem(welcomeKey)) return;
  } catch {
    // The message can still open when session storage is unavailable.
  }

  const dialog = document.createElement("dialog");
  dialog.className = "welcome-modal";
  dialog.setAttribute("aria-labelledby", "welcome-title");
  dialog.setAttribute("aria-describedby", "welcome-description welcome-service-area");
  dialog.innerHTML = `
    <div class="welcome-content">
      <h2 id="welcome-title">Simple projects are welcome.</h2>
      <p id="welcome-description">You’ll see a wide range of automation expertise here, from home lighting to commercial controls. If all you want is a porch light on a schedule or an alert when a pipe leaks, we can help with that too.</p>
      <p id="welcome-service-area"><strong>We work only in select parts of western and central Long Island and the New York tri-state area.</strong></p>
      <form class="welcome-actions" method="dialog">
        <button class="button primary" type="submit" autofocus>Continue to site</button>
        <button class="welcome-close" type="submit" aria-label="Close welcome message">
          <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </form>
    </div>`;
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();

  try {
    session?.setItem(welcomeKey, "1");
  } catch {
    // Keep the message dismissible if the browser blocks storage writes.
  }
}

showWelcome();

const matrix = document.querySelector("[data-matrix]");
const canvasContext = matrix?.getContext("2d");
if (canvasContext) {
  const motionToggle = document.querySelector("[data-matrix-toggle]");
  const motionKey = "automation:matrix-motion";
  const glyphs = "01⌁⋮+⟐∷⌗∴∆⋄⊕≋⟂⋅⨯";
  const cell = 22;
  const rowInterval = 80;
  const fadeSteps = 12;
  let columns = [];
  let rows = [];
  let step = 0;
  let timer;
  let paused = false;

  try {
    paused = sessionStorage.getItem(motionKey) === "pause";
  } catch {
    // The control still works for this page if storage is unavailable.
  }

  function createColumn() {
    const period = fadeSteps * 2 + 6 + Math.floor(Math.random() * 36);
    return { period, offset: Math.floor(Math.random() * period) };
  }

  function createGlyph({ period, offset }, rowStep) {
    const phase = ((rowStep + offset) % period + period) % period;
    const strength = Math.max(0, 1 - Math.abs(phase - fadeSteps) / fadeSteps);
    return {
      letter: glyphs[Math.floor(Math.random() * glyphs.length)],
      opacity: strength * .48,
    };
  }

  function renderMatrix() {
    canvasContext.clearRect(0, 0, columns.length * cell, rows.length * cell);
    canvasContext.font = "12px monospace";
    canvasContext.fillStyle = "#5b4ea6";
    rows.forEach((row, rowIndex) => {
      row.forEach(({ letter, opacity }, columnIndex) => {
        if (!opacity) return;
        canvasContext.globalAlpha = opacity;
        canvasContext.fillText(letter, columnIndex * cell + 5, rowIndex * cell + 15);
      });
    });
    canvasContext.globalAlpha = 1;
  }

  function resizeMatrix() {
    const { width, height } = matrix.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    matrix.width = Math.round(width * ratio);
    matrix.height = Math.round(height * ratio);
    canvasContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    columns = Array.from({ length: Math.ceil(width / cell) }, (_, index) => columns[index] ?? createColumn());
    rows = Array.from({ length: Math.ceil(height / cell) }, (_, rowIndex) =>
      columns.map((column, columnIndex) => rows[rowIndex]?.[columnIndex] ?? createGlyph(column, step - rowIndex))
    );
    renderMatrix();
  }

  function advance() {
    step += 1;
    rows.unshift(columns.map(column => createGlyph(column, step)));
    rows.pop();
    renderMatrix();
    timer = setTimeout(advance, rowInterval);
  }

  function updateMotion() {
    clearTimeout(timer);
    if (motionToggle) motionToggle.textContent = paused ? "Play background animation" : "Pause background animation";
    if (!paused && !document.hidden) timer = setTimeout(advance, rowInterval);
  }

  if (motionToggle) {
    motionToggle.hidden = false;
    motionToggle.addEventListener("click", () => {
      paused = !paused;
      try {
        sessionStorage.setItem(motionKey, paused ? "pause" : "play");
      } catch {
        // Keep the current choice in memory.
      }
      updateMotion();
    });
  }

  document.addEventListener("visibilitychange", updateMotion);
  new ResizeObserver(resizeMatrix).observe(matrix);
  updateMotion();
}

document.querySelector(".case-list")?.addEventListener("click", event => {
  const button = event.target.closest("button[data-case]");
  if (!button) return;
  const explorer = button.closest(".explorer");
  explorer.querySelectorAll("[data-case]").forEach(item => item.setAttribute("aria-pressed", item === button));
  const selected = button.getAttribute("aria-controls");
  explorer.querySelectorAll(".scenario").forEach(example => {
    example.hidden = example.id !== selected;
  });
});

const form = document.querySelector("#quote-form");
if (form) {
  const project = form.elements.namedItem("project");
  const projectType = new URLSearchParams(location.search).get("project");
  if (projectType === "residential" || projectType === "commercial") project.value = projectType;
  form.hidden = false;
  form.addEventListener("submit", event => {
    event.preventDefault();
    const fields = new FormData(form);
    const availability = fields.get("availability").trim();
    const subject = "RunAutomatic site estimate request";
    const body = [
      "Hello RunAutomatic,",
      "",
      "I'd like to request a site estimate for the following project.",
      "",
      `Name: ${fields.get("name").trim()}`,
      `Email: ${fields.get("email").trim()}`,
      `Project type: ${project.selectedOptions[0].textContent}`,
      `Preferred availability: ${availability || "Flexible"}`,
      "",
      "Project details",
      fields.get("details").trim(),
      "",
      "Site estimate deposit: $300",
    ].join("\n").replace(/\r?\n/g, "\r\n");
    const email = `${form.action}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    form.querySelector(".form-status").textContent = "If no draft opens, check your default email app and try again.";
    window.location.href = email;
  });
}
