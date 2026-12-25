const state = {
  dataset: "blobs",

  points: [],

  line: {
    start: { x: 0, y: -1 },
    end: { x: 0, y: 1 },
  },
  dragging: null,
};

const neuronState = {
  w1: 2,
  w2: 2,
  bias: -1,
  mouse: null,
  points: [],
  width: 0,
  height: 0,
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

  if (typeof refreshNeuronDataset === "function") {
    refreshNeuronDataset();
  }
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

  updateAccuracy();

  // neuron render()
  if (!neuronState.width || !neuronState.height) {
    return;
  }

  drawNeuronBg()

  drawNeuronHeatmap();

  drawNeuronPoints();

  drawNeuronHover();

  updateNeuronFeedback();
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

canvas.addEventListener("pointermove", (event) => {
  if (!state.dragging) return;

  const point = ponterToPoint(event);

  state.line[state.dragging] = {
    x: Math.max(-1, Math.min(1, point.x)),

    y: Math.max(-1, Math.min(1, point.y)),
  };
  render();
});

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


// chapter 2

/**
 * Activation function - sigmoid
 * σ(x) = 1 / (1 + e^(−x))
 */

function sigmoid(z) {
  return 1 / (1 + Math.exp(-z));
}

/**
 * Nuron Calculaton
 * z = (x*w1 + y*w2 + bias )
 */

function nuronPrediction(x, y) {
  const weightedInput =
    x * neuronState.w1 + y * neuronState.w2 + neuronState.bias;

  return sigmoid(weightedInput);
}
function getNeuronDataset() {
  return state.dataset;
}

// DATA GENERATION

function generateNuronPoints(dataset = "blobs") {
  const points = [];
  function random(min, max) {
    return Math.random() * (max - min) + min;
  }

  function gaussian() {
    let u = 0;
    let v = 0;

    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();

    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  while (points.length < 60) {
    let x;
    let y;
    let color;

    if (dataset === "blobs") {
      color = points.length % 2;
      if (color === 0) {
        x = -0.5 + gaussian() * 0.23;
        y = -0.4 + gaussian() * 0.23;
      } else {
        x = 0.5 + gaussian() * 0.23;
        y = 0.4 + gaussian() * 0.23;
      }
    } else if (dataset === "rings") {
      x = random(-0.95, 0.95);
      y = random(-0.95, 0.95);

      const distance = Math.hypot(x, y);
      color = distance < 0.55 ? 1 : 0;

      if (Math.abs(distance - 0.55) < 0.09) {
        continue;
      }
    }
    // xor dataset
    else {
      x = random(-0.95, 0.95);
      y = random(-0.95, 0.95);

      if (Math.abs(x) < 0.1 || Math.abs(y) < 0.1) {
        continue;
      }
      color = x * y > 0 ? 1 : 0;
    }
    if (Math.abs(x) <= 1 && Math.abs(y) <= 1) {
      points.push({
        x,
        y,
        color,
      });
    }
  }
  return points;
}

// canvas

const neuronCanvas = $(".neuron-canvas");
const neuronCtx = neuronCanvas.getContext("2d");

function resizeNeuronCanvas() {
  const rect = neuronCanvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  neuronState.width = rect.width;
  neuronState.height = rect.height;

  neuronCanvas.width = Math.round(rect.width * pixelRatio);
  neuronCanvas.height = Math.round(rect.height * pixelRatio);

  neuronCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  render();
}

/**
 * Draw bg - neuron
 */

function drawNeuronBg() {
  const ctx = neuronCtx;

  const width = neuronState.width;
  const height = neuronState.height;

  ctx.fillStyle = "#0a0e22";

  ctx.fillRect(0, 0, width, height);

  // Grid

  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;

  ctx.beginPath();

  for (let i = 1; i < 8; i++) {
    const position = i / 8;

    ctx.moveTo(width * position, 0);
    ctx.lineTo(width * position, height);

    ctx.moveTo(0, height * position);
    ctx.lineTo(width, height * position);
  }

  ctx.stroke();

  // Center axes

  ctx.strokeStyle = "rgba(255,255,255,0.2)";

  ctx.beginPath();

  ctx.moveTo(width / 2, 0);
  ctx.lineTo(width / 2, height);

  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);

  ctx.stroke();
}

/**
 * Draw neuron heatmap
 */

function drawNeuronHeatmap() {
  const width = neuronState.width;
  const height = neuronState.height;

  const resolution = 70;

  const cellWidth = width / resolution;
  const cellHeight = width / resolution;

  const ctx = neuronCtx;

  for (let row = 0; row < resolution; row++) {
    for (let col = 0; col < resolution; col++) {
      const x = (col / (resolution - 1)) * 2 - 1;
      const y = 1 - (row / (resolution - 1)) * 2;
      const prediction = nuronPrediction(x, y);

      const red = 255 + (34 - 255) * prediction;
      const green = 61 + (211 - 61) * prediction;
      const blue = 139 + (238 - 139) * prediction;

      ctx.fillStyle = `rgba(
        ${red},
        ${green},
        ${blue},
        0.55
      )`;

      ctx.fillRect(
        col * cellWidth,
        row * cellHeight,
        cellWidth + 1,
        cellHeight + 1
      );
    }
  }
}

function drawNeuronPoints() {
  const ctx = neuronCtx;
  neuronState.points.forEach((point) => {
    const x = mapX(point.x, neuronState.width);
    const y = mapY(point.y, neuronState.height);

    const color = point.color === 1 ? "#22d3ee" : "#ff3d8b";

    ctx.beginPath();

    ctx.arc(x, y, 5, 0, Math.PI * 2);

    ctx.fillStyle = color;
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.2;

    ctx.stroke();
  });
}

function drawNeuronHover() {
  const point = neuronState.mouse;

  if (!point) return;

  const ctx = neuronCtx;

  const x = mapX(point.x, neuronState.width);
  const y = mapY(point.y, neuronState.height);

  const prediction = nuronPrediction(point.x, point.y);

  ctx.beginPath();

  ctx.arc(x, y, 12, 0, Math.PI * 2);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;

  ctx.stroke();

  const label = `${Math.round(prediction * 100)}%`;

  ctx.font = "bold 12px sans-serif";
  const textWidth = ctx.measureText(label).width;

  const labelX = Math.min(
    neuronState.width - textWidth - 20,
    Math.max(5, x + 15)
  );

  const labelY = Math.max(20, y - 15);
  ctx.fillStyle = "#0a0e22";

  ctx.fillRect(labelX - 5, labelY - 14, textWidth + 10, 22);

  ctx.fillStyle = "#ffffff";

  ctx.fillText(label, labelX, labelY + 2);
}

function calculateneuronAccuracy() {
  let correct = 0;

  for (const point of neuronState.points) {
    const prediction = nuronPrediction(point.x, point.y);

    const predictedClass = prediction >= 0.5 ? 1 : 0;

    if (predictedClass === point.color) {
      correct++;
    }
  }

  return correct / neuronState.points.length;
}



// update feadbaack .

function updateNeuronFeedback() {
  const accuracy = calculateneuronAccuracy()
  const percentage = Math.round(accuracy * 100);

  $(".neuron-ac").textContent = `${percentage}%`;
  $("#neuron-accuracy-fill").style.width = `${percentage}%`;

  const point = neuronState.mouse;

  if (!point) {
    $(".neuron-feedback").innerHTML =
      "Hover over the map to inspect a neuron calculation.";
    return;
  }

  const w1 = neuronState.w1;
  const w2 = neuronState.w2;
  const bias = neuronState.bias;

  const firstInput = point.x * w1;
  const secondInput = point.y * w2;

  const tot = firstInput + secondInput + bias;

  const output = sigmoid(tot);

  const prediction = output >= 0.5 ? "Cyan" : "Magenta";
  const confidence = Math.round((output >= 0.5 ? output : 1 - output) * 100);
  $(".neuron-feedback").innerHTML = `
  <strong>NEURON CALCULATION</strong><br>
  (${point.x.toFixed(2)} × ${w1.toFixed(1)})
    +
    (${point.y.toFixed(2)} × ${w2.toFixed(1)})
    +
    ${bias.toFixed(1)}

    =

    <span class="feedback-number">
      ${tot.toFixed(2)}
    </span>

    <br>

    Sigmoid output:
    <strong>${output.toFixed(3)}</strong>

    <br>

     Prediction:
    <strong>${prediction}</strong>

    · Confidence:
    <strong>${confidence}%</strong>

  `;
}

function updateNeuronValues() {
  neuronState.w1 = Number($("#neuron-w1").value);
  neuronState.w2 = Number($("#neuron-w2").value);
  neuronState.bias = Number($("#neuron-bias").value);

  $("#w1-value").textContent = neuronState.w1.toFixed(1);

  $("#w2-value").textContent = neuronState.w2.toFixed(1);
  $("#bias-value").textContent = neuronState.bias.toFixed(1);

  render();
}

// handle inputs

$("#neuron-w1").addEventListener("input", updateNeuronValues);
$("#neuron-w2").addEventListener("input", updateNeuronValues);
$("#neuron-bias").addEventListener("input", updateNeuronValues);

// reser button handler
$("#neuron-reset").addEventListener("click", () => {
  $("#neuron-w1").value = 2;
  $("#neuron-w2").value = 2;
  $("#neuron-bias").value = -1;
  updateNeuronValues();
});


// canvas hover 


neuronCanvas.addEventListener("pointermove", event => {
  const rect = neuronCanvas.getBoundingClientRect();

  const x = (event.clientX - rect.left) / rect.width;

  const y = (event.clientY - rect.top) / rect.height;

  neuronState.mouse = {
    x: x * 2 - 1,
    y: 1 - y * 2,
  };
  render()


});

neuronCanvas.addEventListener("pointerleave", () => {
  neuronState.mouse = null;

  render()
});

function refreshNeuronDataset(){
  neuronState.points = generateNuronPoints(
    getNeuronDataset()
  )
  render()
}


// resize 
const neuronResizeObserver = new ResizeObserver(() => {
  resizeNeuronCanvas();
});

neuronResizeObserver.observe(neuronCanvas);


// ----------------

// INIT
window.addEventListener("resize", resizeCanvas);
selectDataset("blobs");
resizeCanvas();


neuronState.points = generateNuronPoints(state.dataset)
updateNeuronValues()
resizeNeuronCanvas()
