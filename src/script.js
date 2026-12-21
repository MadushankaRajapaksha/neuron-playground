const state = {
  dataset: "blobs",

  points: [],

  line: {
    start: { x: 0, y: -1 },
    end: { x: 0, y: 1 },
  },
  dragging: null,
};

// helper func select
const $ = (e) => document.querySelector(e);

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

const datasetButtons = $(".chips").querySelectorAll(".dataset-button");
const canvas = $(".pattern-canvas");
const ctx = canvas.getContext("2d");
 
 
//  * dataset genration
 

/**
 *
 * Blobs: two separate clusters
 */

function generateBlobs() {
  const points = [];
  for (let i = 0; i < 30; i++) {
    points.push({
      x: randomBetween(-0.85, -0.2),
      y: randomBetween(-0.8, 0.8),
      c: 0,
    });
    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(-0.8, 0.8),
      c: 1,
    });
  }
  return points;
}

/**
 * rings: inner circle and outer  circle
 */

function generateRing() {
  const points = [];

  for (let i = 0; i < 30; i++) {
    const angle1 = randomBetween(0, Math.PI * 2);
    const angle2 = randomBetween(0, Math.PI * 2);

    const innerRadius = randomBetween(0.05, 0.35);
    const outerRadius = randomBetween(0.58, 0.85);

    points.push({
      x: Math.cos(angle1) * innerRadius,
      y: Math.sin(angle1) * innerRadius,
      c: 0,
    });
    points.push({
      x: Math.cos(angle2) * outerRadius,
      y: Math.sin(angle2) * outerRadius,
      c: 1,
    });
  }

  return points;
}

/**
 * xor: four alternating quadrantss
 *
 */

function generateXOR() {
  const points = [];
  for (let i = 0; i < 15; i++) {
    points.push({
      x: randomBetween(-0.85, -0.2),
      y: randomBetween(0.2, 0.85),
      c: 0,
    });
    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(-0.85, -0.2),
      c: 0,
    });

    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(0.2, 0.85),
      c: 1,
    });
    points.push({
      x: randomBetween(-0.85, -0.2),
      y: randomBetween(-0.85, -0.2),
      c: 1,
    });
  }
  return points;
}

// console.log(generateBlobs())
// console.log(generateRing())
// console.log(generateXOR())

function selectDataset(name) {
  state.dataset = name;

  if (name === "blobs") state.points = generateBlobs();
  if (name === "rings") state.points = generateRing();
  if (name === "xor") state.points = generateXOR();

  // reset line
  state.line.start = { x: 0, y: -1 };
  state.line.end = { x: 0, y: 1 };

  datasetButtons.forEach((b) => {
    const active = b.dataset.d === name;

    b.classList.toggle("on", active);
    b.setAttribute("aria-pressed", active);
  });
  render();
}

// canvas

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(rect.width * pixelRatio);
  canvas.height = Math.round(rect.height * pixelRatio);

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  render();
}

function mapX(x, width) {
  return ((x + 1) / 2) * width;
}

function mapY(y, height) {
  return ((1 - y) / 2) * height;
}

function ponterToPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: 1 - ((event.clientY - rect.top) / rect.height) * 2,  
  };
}

// darw bg

function drawBg(width, height) {
  ctx.fillStyle = "#0a0e22";
  ctx.fillRect(0, 0, width, height);

  // Grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  const gridSize = width / 10;

  for (let i = 0; i < 10; i++) {
    const position = i * gridSize;

    ctx.beginPath();

    ctx.moveTo(position, 0);
    ctx.lineTo(position, height);

    ctx.stroke();

    ctx.beginPath();

    ctx.moveTo(0, position);
    ctx.lineTo(width, position);

    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();

  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);

  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);

  ctx.stroke();
}

/**
 * drwa data points ctx
 */
function drawPoints(width, height) {
  state.points.forEach((p) => {
    const x = mapX(p.x, width);
    const y = mapY(p.y, height);

    const radius = Math.max(3.5, width / 75);

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);

    ctx.fillStyle = p.c === 0 ? "#ff3d8b " : "#22d3ee";
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1;

    ctx.stroke();
  });
}

function getSide(point) {
  const start = state.line.start;
  const end = state.line.end;

  return (
    (end.x - start.x) * (point.y - start.y) -
    (end.y - start.y) * (point.x - start.x)
  );
}

function predict(point) {
  return getSide(point) > 0 ? 0 : 1;
}

function drawBoundary(width, height) {
  const start = state.line.start;
  const end = state.line.end;

  const dx = end.x - start.x;
  const dy = end.y - start.y;

  const extend = 10;

  const x1 = start.x - dx * extend;
  const y1 = start.y - dy * extend;

  const x2 = start.x + dx * extend;
  const y2 = start.y + dy * extend;

  ctx.beginPath();

  ctx.moveTo(mapX(x1, width), mapY(y1, height));
  ctx.lineTo(mapX(x2, width), mapY(y2, height));

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;

  ctx.stroke();

  [start, end].forEach((point) => {
    const x = mapX(point.x, width);
    const y = mapY(point.y, height);

    ctx.beginPath();

    ctx.arc(x, y, 9, 0, Math.PI * 2);

    ctx.fillStyle = "#ffffff";

    ctx.fill();

    ctx.strokeStyle = "#0a0e22";
    ctx.lineWidth = 2;

    ctx.stroke();
  });
}

/**
 * calculate accuracy
 */

function calculateAccuray() {
  let correct = 0;
  state.points.forEach((point) => {
    const prediction = predict(point);
    if (prediction === point.c) {
      correct++;
    }
  });
  return (correct / state.points.length) * 100;
}

/**
 * update accuracy
 */

function updateAccuracy() {
  const accuracy = calculateAccuray();
  $(".ac-value").textContent = `${Math.round(accuracy)}%`;
  $(".ac-fill").style.width = `${accuracy}%`;

  const feedback = $("#experiment-feedback");

  if (state.dataset === "xor") {
    feedback.textContent =
      "XOR needs a more complex boundary. One straight line cannot separate these groups.";
  } else if (state.dataset === "rings") {
    feedback.textContent =
      "A straight line cannot separate the inner and outer rings perfectly.";
  } else if (accuracy >= 90) {
    feedback.textContent =
      "Great! Your line has separated most of the two groups.";
  } else {
    feedback.textContent =
      "Keep dragging the handles until the two colors are separated.";
  }
}

/**
 * RENDER
 */

function render() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;

  if (!width || !height) return;
  ctx.clearRect(0, 0, width, height);

  drawBg(width, height);

  drawPoints(width, height);

  drawBoundary(width, height);

  updateAccuracy()
}

// drag handdle
canvas.addEventListener("pointerdown", (event) => {
  const pointer = ponterToPoint(event);

  const startDistance = distance(pointer, state.line.start);
  const endDistance = distance(pointer, state.line.end);

  const handleRadius = 0.2;
  if (Math.min(startDistance, endDistance) > handleRadius) {
    return;
  }

  state.dragging = startDistance < endDistance ? "start" : "end";

  canvas.setPointerCapture(event.pointerId);

  
});

canvas.addEventListener("pointermove", event => {
    if (!state.dragging) return


    const point = ponterToPoint(event)

    state.line[state.dragging] = {
        x: Math.max(-1, Math.min(1, point.x)),

        y: Math.max(-1, Math.min(1, point.y))

  

    }
    render()
})

function stopDragging() {
  state.dragging = null;
}

canvas.addEventListener("pointerup", stopDragging);
canvas.addEventListener("pointercancel", stopDragging);

/** dataset selct handle */
datasetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    selectDataset(button.dataset.d);
  });
});

// INIT 
window.addEventListener("resize",resizeCanvas)
selectDataset("blobs")
resizeCanvas()
