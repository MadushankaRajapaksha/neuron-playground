const state = {
  dataset: "blobs",
  width: 0,
  height: 0,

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

const networkState = {
  hidden: 3,
  weights: [],
  hiddenBiases: [],
  outputWeight: [],
  outputBias: 0,
  points: [],
  mouse: null,
  width: 0,
  height: 0,
};

const predictState = {
  selectedClass: 0,
  points: [],
  width: 0,
  height: 0,
};

const gradientState = {
  x: 0,
  y: 0,
  steps: 0,
  learningRate: 0.1,
  dragging: false,
  width: 0,
  height: 0,
  surface: [],
  minLoss: 0,
  maxLoss: 1,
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

const networkCanvas = $(".network-canvas");
const networkCtx = networkCanvas.getContext("2d");
const networkDiagram = $("#network-diagram");
const networkFeedback = $(".network-feedback");

const predictCanvas = $("#prediction-canvas");

const predictCtx = predictCanvas.getContext("2d");

const gradientCanvas = $("#landscape-canvas");
const gradientCtx = gradientCanvas.getContext("2d");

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
      color: 0,
    });
    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(-0.8, 0.8),
      color: 1,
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
      color: 0,
    });
    points.push({
      x: Math.cos(angle2) * outerRadius,
      y: Math.sin(angle2) * outerRadius,
      color: 1,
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
      color: 0,
    });
    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(-0.85, -0.2),
      color: 0,
    });

    points.push({
      x: randomBetween(0.2, 0.85),
      y: randomBetween(0.2, 0.85),
      color: 1,
    });
    points.push({
      x: randomBetween(-0.85, -0.2),
      y: randomBetween(-0.85, -0.2),
      color: 1,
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

function resizeCanvas(canvas, ctx, state) {
  const rect = canvas.getBoundingClientRect();

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(rect.width * pixelRatio);
  canvas.height = Math.round(rect.height * pixelRatio);

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  if (state) {
    state.width = rect.width;
    state.height = rect.height;
  }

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
    if (prediction === point.color) {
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

  const dataState = state;
  const dataCtx = ctx;
  dataState.width = width;
  dataState.height = height;

  drawPoint(dataCtx, dataState);

  drawBoundary(width, height);

  updateAccuracy();

  // neuron render()
  if (neuronState.width && neuronState.height) {
    drawNeuronBg(neuronCtx, neuronState);
    drawHeatmap(
      neuronCtx,
      neuronState.width,
      neuronState.height,
      70,
      nuronPrediction
    );
    drawPoint(neuronCtx, neuronState);
    drawHover(neuronCtx, neuronState, nuronPrediction);
    updateNeuronFeedback();
  }

  // neuron network
  if (networkState.width && networkState.height) {
    drawNeuronBg(networkCtx, networkState);
    drawHeatmap(
      networkCtx,
      networkState.width,
      networkState.height,
      65,
      getNetworkPrediction
    );
    drawPoint(networkCtx, networkState);
    drawHover(networkCtx, networkState, getNetworkPrediction);
    drawNetworkDiagram();
    updateNetworkStats();
    updateNetworkFeedback();
  }

  if (predictCtx && predictState.width && predictState.height) {
    predictCtx.clearRect(0, 0, predictState.width, predictState.height);
    drawDecisionMap();
    drawPredictGrid();
    drawTestPoints();
  }

  if (gradientCtx && gradientState.width && gradientState.height) {
    gradientCtx.clearRect(0, 0, gradientState.width, gradientState.height);
    drawSurface();
    drawGradientGrid();
    drawGradientPoint();
    updateMetrics();
  }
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

function drawNeuronBg(ctx, state) {
  const width = state.width;
  const height = state.height;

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

// function drawNeuronHeatmap() {
//   const width = neuronState.width;
//   const height = neuronState.height;

//   const resolution = 70;

//   const cellWidth = width / resolution;
//   const cellHeight = height / resolution;

//   const ctx = neuronCtx;

//   for (let row = 0; row < resolution; row++) {
//     for (let col = 0; col < resolution; col++) {
//       const x = (col / (resolution - 1)) * 2 - 1;
//       const y = 1 - (row / (resolution - 1)) * 2;
//       const prediction = nuronPrediction(x, y);

//       const red = 255 + (34 - 255) * prediction;
//       const green = 61 + (211 - 61) * prediction;
//       const blue = 139 + (238 - 139) * prediction;

//       ctx.fillStyle = `rgba(
//         ${red},
//         ${green},
//         ${blue},
//         0.55
//       )`;

//       ctx.fillRect(
//         col * cellWidth,
//         row * cellHeight,
//         cellWidth + 1,
//         cellHeight + 1
//       );
//     }
//   }
// }

function drawHeatmap(ctx, width, height, resolution, predict) {
  const cellWidth = width / resolution;
  const cellHeight = height / resolution;

  for (let row = 0; row < resolution; row++) {
    for (let col = 0; col < resolution; col++) {
      const x = (col / (resolution - 1)) * 2 - 1;
      const y = 1 - (row / (resolution - 1)) * 2;
      const prediction = predict(x, y);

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

function drawPoint(ctx, state) {
  state.points.forEach((point) => {
    const x = mapX(point.x, state.width);
    const y = mapY(point.y, state.height);

    // const color = point.color === 1 ? "#22d3ee" : "#ff3d8b";

    ctx.beginPath();

    ctx.arc(x, y, 5, 0, Math.PI * 2);

    ctx.fillStyle = point.color === 1 ? "#22d3ee" : "#ff3d8b";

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

  ctx.arc(x, y, 14, 0, Math.PI * 2);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // inner dot
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  const label = `${Math.round(prediction * 100)}%`;

  ctx.font = "bold 14px 'Bricolage Grotesque', sans-serif";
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

function drawHover(ctx, state, predict) {
  const point = state.mouse;

  if (!point) return;

  // const ctx = neuronCtx;

  const x = mapX(point.x, state.width);
  const y = mapY(point.y, state.height);

  const prediction = predict(point.x, point.y);

  ctx.beginPath();

  ctx.arc(x, y, 12, 0, Math.PI * 2);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;

  ctx.stroke();

  const label = `${Math.round(prediction * 100)}%`;

  ctx.font = "bold 12px sans-serif";
  const textWidth = ctx.measureText(label).width;

  const labelX = Math.min(state.width - textWidth - 20, Math.max(5, x + 15));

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
  const accuracy = calculateneuronAccuracy();
  const percentage = Math.round(accuracy * 100);
  const panel = $(".feedback");

  $(".neuron-ac").textContent = `${percentage}%`;
  $("#neuron-accuracy-fill").style.width = `${percentage}%`;

  const point = neuronState.mouse;

  if (!point) {
    panel.classList.remove("is-visible");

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
  <strong class="header">NEURON CALCULATION</strong> 
  <p>(${point.x.toFixed(2)} × ${w1.toFixed(1)})
    +
    (${point.y.toFixed(2)} × ${w2.toFixed(1)})
    +
    ${bias.toFixed(1)}
    =
    <span class="feedback-number">
      ${tot.toFixed(2)}
    </span>
    <p>
  
    Sigmoid output:
    <strong>${output.toFixed(3)}</strong>

    

    Prediction:
    <strong>${prediction}</strong>

    · Confidence:
    <strong>${confidence}%</strong>

  `;
  panel.classList.add("is-visible");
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

neuronCanvas.addEventListener("pointermove", (event) => {
  const rect = neuronCanvas.getBoundingClientRect();

  const x = (event.clientX - rect.left) / rect.width;

  const y = (event.clientY - rect.top) / rect.height;

  neuronState.mouse = {
    x: x * 2 - 1,
    y: 1 - y * 2,
  };
  render();
});

neuronCanvas.addEventListener("pointerleave", () => {
  neuronState.mouse = null;

  render();
});

function refreshNeuronDataset() {
  neuronState.points = generateNuronPoints(getNeuronDataset());
  networkState.points = neuronState.points;
  render();
}

// resize
const neuronResizeObserver = new ResizeObserver(() => {
  resizeNeuronCanvas();
});

neuronResizeObserver.observe(neuronCanvas);

// ----------------

/**
 * random weight generator
 *
 */

function networkRandomWeight() {
  return (Math.random() * 2 - 1) * 1.2;
}

function initNetwork() {
  const count = networkState.hidden;

  networkState.weights = [];
  networkState.hiddenBiases = [];
  networkState.outputWeight = [];

  for (let i = 0; i < count; i++) {
    networkState.weights.push([networkRandomWeight(), networkRandomWeight()]);
    networkState.hiddenBiases.push(networkRandomWeight() * 0.3);
    networkState.outputWeight.push(networkRandomWeight());
  }

  networkState.outputBias = networkRandomWeight() * 0.3;

  render();
}
/**
 * forwerd propergation
 */

function networkForwerd(x, y) {
  const hiddenOutputs = [];

  if (!networkState.weights.length) {
    return { hidden: [], output: 0.5, weightedSum: 0 };
  }

  for (let i = 0; i < networkState.hidden; i++) {
    const weights = networkState.weights[i];
    const bias = networkState.hiddenBiases[i];
    const z = x * weights[0] + y * weights[1] + bias;
    hiddenOutputs.push(Math.tanh(z));
  }

  let outputSum = networkState.outputBias;
  for (let i = 0; i < networkState.hidden; i++) {
    outputSum += hiddenOutputs[i] * networkState.outputWeight[i];
  }

  const prediction = sigmoid(outputSum);

  return { hidden: hiddenOutputs, output: prediction, weightedSum: outputSum };
}

function getNetworkPrediction(x, y) {
  return networkForwerd(x, y).output;
}

// calculate accuracy
function calculateNetworkAccuracy() {
  const points = neuronState.points;
  if (!points.length) return 0;

  let correct = 0;

  for (const point of points) {
    const output = getNetworkPrediction(point.x, point.y);

    const predictedClass = output >= 0.5 ? 1 : 0;

    if (predictedClass === point.color) {
      correct++;
    }
  }
  return correct / points.length;
}

function drawNetworkDiagram() {
  const count = networkState.hidden;

  const centerX = 210;
  const inputX = 55;
  const hiddenX = 210;
  const outputX = 365;

  const inputY = [85, 150];
  const outputY = 118;

  const hiddenGap = Math.min(42, 150 / count);

  const hiddenStart = 118 - ((count - 1) * hiddenGap) / 2;

  let svg = "";

  function connectionColor(weight) {
    return weight >= 0 ? "#22d3ee" : "#ff3d8b";
  }

  function connectionWidth(weight) {
    return Math.min(5, 0.8 + Math.abs(weight) * 2);
  }

  for (let i = 0; i < count; i++) {
    const y = hiddenStart + i * hiddenGap;

    for (let j = 0; j < 2; j++) {
      const weight = networkState.weights[i][j];

      svg += `
        <line
          x1="${inputX}"
          y1="${inputY[j]}"
          x2="${hiddenX}"
          y2="${y}"
          stroke="${connectionColor(weight)}"
          stroke-width="${connectionWidth(weight)}"
          opacity="0.85"
        />
      `;
    }
  }

  for (let i = 0; i < count; i++) {
    const y = hiddenStart + i * hiddenGap;

    const weight = networkState.outputWeight[i];

    svg += `
      <line
        x1="${hiddenX}"
        y1="${y}"
        x2="${outputX}"
        y2="${outputY}"
        stroke="${connectionColor(weight)}"
        stroke-width="${connectionWidth(weight)}"
        opacity="0.85"
      />
    `;
  }

  function node(x, y, radius, fill, label) {
    return `
      <circle
        cx="${x}"
        cy="${y}"
        r="${radius}"
        fill="${fill}"
        stroke="#8795c4"
        stroke-width="1.5"
      />

      <text
        x="${x}"
        y="${y + 3.5}"
        text-anchor="middle"
        font-size="10"
        fill="#ffffff">
        ${label}
      </text>
    `;
  }
  // Input nodes

  svg += node(inputX, inputY[0], 15, "#24345b", "x₁");
  svg += node(inputX, inputY[1], 15, "#24345b", "x₂");

  //hidden nodes

  for (let i = 0; i < count; i++) {
    const y = hiddenStart + i * hiddenGap;
    const activation = networkState.mouse
      ? networkForwerd(networkState.mouse.x, networkState.mouse.y).hidden[i]
      : 0;

    const opacity = Math.abs(activation);

    const fill =
      activation >= 0
        ? `rgba(34,211,238,${0.2 + opacity * 0.8})`
        : `rgba(255,61,139,${0.2 + opacity * 0.8})`;

    svg += node(hiddenX, y, 13, fill, "");
  }

  // output node
  let outputLable = "y";
  let outputFill = "#24345b";

  if (networkState.mouse) {
    const result = networkForwerd(networkState.mouse.x, networkState.mouse.y);

    outputLable = `${Math.round(result.output * 100)}%`;
    outputFill = result.output >= 0.5 ? "#0e8298" : "#a5285b";
  }
  svg += node(outputX, outputY, 17, outputFill, outputLable);

  svg += `
    <g
      fill="#8795c4"
      font-size="11"
      text-anchor="middle">

      <text x="${inputX}" y="208">INPUT</text>
      <text x="${hiddenX}" y="208">HIDDEN</text>
      <text x="${outputX}" y="208">OUTPUT</text>

    </g>
  `;

  networkDiagram.innerHTML = svg;
}

function updateNetworkStats() {
  const hidden = networkState.hidden;

  // 2H input weights + H hidden biases
  // + H output weights + 1 output bias

  const parameters = 4 * hidden + 1;

  const accuracy = calculateNetworkAccuracy();

  $("#neuron-count").textContent = hidden;
  $("#network-architecture-label").textContent = `2 → ${hidden} → 1`;
  $("#net-stat-hidden").textContent = hidden;
  $("#net-stat-parameters").textContent = parameters;
  $("#net-stat-accuracy").textContent = `${Math.round(accuracy * 100)}%`;
}
function updateNetworkFeedback() {
  const point = networkState.mouse;
  const panel = $(".network-feedback");

  if (!point) {
    panel.classList.remove("is-visible");
    return;
  }

  const result = networkForwerd(point.x, point.y);

  const hiddenValues = result.hidden
    .map((value, index) => {
      return `H${index + 1}: ${value.toFixed(2)}`;
    })
    .join(" · ");

  const output = result.output;

  const prediction = output >= 0.5 ? "Cyan" : "Magenta";
  const chipClass = output >= 0.5 ? "cyan" : "magenta";

  $(".network-feedback").innerHTML = `
    <strong>FORWARD PROPAGATION</strong>
    <p>Input: <strong>${point.x.toFixed(2)}, ${point.y.toFixed(2)}</strong></p>
    <p>Hidden outputs: <span class="feedback-number">${hiddenValues}</span></p>
    <p>Final output: <strong>${output.toFixed(3)}</strong></p>
    <p>Prediction: <span class="pred-chip ${chipClass}">${prediction}</span></p>
  `;
  panel.classList.add("is-visible");
}

// handle nuron controls

$("#network-minus").addEventListener("click", () => {
  if (networkState.hidden <= 1) return;

  networkState.hidden--;

  initNetwork();
});
$("#network-plus").addEventListener("click", () => {
  if (networkState.hidden >= 6) return;

  networkState.hidden++;

  initNetwork();
});
$("#network-randomize").addEventListener("click", () => {
  initNetwork();
});

networkCanvas.addEventListener("pointermove", (event) => {
  const rect = networkCanvas.getBoundingClientRect();

  const x = (event.clientX - rect.left) / rect.width;

  const y = (event.clientY - rect.top) / rect.height;

  networkState.mouse = {
    x: x * 2 - 1,

    y: 1 - y * 2,
  };

  render();
});

networkCanvas.addEventListener("pointerleave", () => {
  networkState.mouse = null;
  render();
});
const networkResizeObserver = new ResizeObserver(() => {
  resizeCanvas(networkCanvas, networkCtx, networkState);
});

networkResizeObserver.observe(networkCanvas);

// ch4

(() => {
  const lossCanvas = $(".loss-canvas");
  if (!lossCanvas) return;
  const lossCtx = lossCanvas.getContext("2d");

  const MAX_EPOCHS = 500;
  const SAMPLES_PER_FRAME = 12;

  let isTraining = false;
  let animationId = null;

  let epoch = 0;
  let sampleIndex = 0;

  let trainingPoints = [];
  let lossHistory = [];

  let learningRate = Number($("#learning-rate").value);

  let initialWeights = null;

  function saveInitialWeights() {
    initialWeights = {
      weights: [...networkState.weights],
      hiddenBiases: [...networkState.hiddenBiases],
      outputWeight: [...networkState.outputWeight],
      outputBias: networkState.outputBias,
    };
  }

  function restoreInitialWeights() {
    if (!initialWeights) return;

    networkState.weights = [...initialWeights.weights];
    networkState.hiddenBiases = [...initialWeights.hiddenBiases];
    networkState.outputWeight = [...initialWeights.outputWeight];
    networkState.outputBias = initialWeights.outputBias;
  }

  function getTarget(point) {
    return Number(point.color ?? point.label ?? point.class ?? point.target);
  }
  function shufflePoints(points) {
    const shuffled = [...points];

    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
  }

  function calculateLoss() {
    if (!neuronState.points.length) return 0;

    let totalLoss = 0;
    const epsilon = 1e-7;

    for (const point of neuronState.points) {
      const prediction = networkForwerd(point.x, point.y).output;

      const target = getTarget(point);

      const safePrediction = Math.min(
        1 - epsilon,
        Math.max(epsilon, prediction)
      );

      totalLoss += -(
        target * Math.log(safePrediction) +
        (1 - target) * Math.log(1 - safePrediction)
      );
    }
    return totalLoss / neuronState.points.length;
  }

  function calculateAccuracy() {
    const points = neuronState.points;
    if (!points.length) return 0;

    let correct = 0;

    for (const point of points) {
      const prediction = networkForwerd(point.x, point.y).output;
      const predictedClass = prediction >= 0.5 ? 1 : 0;
      if (predictedClass == getTarget(point)) {
        correct++;
      }
    }

    return (correct / points.length) * 100;
  }

  /* 
  BACKPROPERGATION

  FOWERD:
    z = x*w1 + y*w2 + bias
    hidden = tanh(z)
    output = sigmoid(sum(hidden * outputWeights) + outputBias)
  
   Backward:
      outputError = prediction - target
  
  
  */

  function trainOnPoint(point) {
    const x = point.x;
    const y = point.y;

    const target = getTarget(point);

    const results = networkForwerd(x, y);

    const hiddenActivations = results.hidden;
    const prediction = results.output;

    const outputErr = prediction - target;

    const oldOutputWeights = [...networkState.outputWeight];

    // calc hidden layer errs

    const hiddenErrs = hiddenActivations.map((activation, index) => {
      const outputErrForHidden = outputErr * oldOutputWeights[index];

      return outputErrForHidden * (1 - activation * activation);
    });

    // update output weight

    for (let i = 0; i < networkState.hidden; i++) {
      networkState.outputWeight[i] -=
        learningRate * outputErr * hiddenActivations[i];
    }

    networkState.outputBias -= learningRate * outputErr;

    // update hidden weigth and bias

    for (let i = 0; i < networkState.hidden; i++) {
      const err = hiddenErrs[i];

      networkState.weights[i][0] -= learningRate * err * x;
      networkState.weights[i][1] -= learningRate * err * y;
      networkState.hiddenBiases[i] -= learningRate * err;
    }
  }

  function drawLossChart() {
    const rect = lossCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = window.devicePixelRatio || 1;

    lossCanvas.width = rect.width * dpr;
    lossCanvas.height = rect.height * dpr;

    lossCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = rect.width;
    const height = rect.height;

    lossCtx.clearRect(0, 0, width, height);

    const padding = {
      top: 12,
      right: 10,
      bottom: 20,
      left: 32,
    };

    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    lossCtx.strokeStyle = "rgba(255,255,255,0.10)";
    lossCtx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const y = padding.top + (chartHeight / 4) * i;

      lossCtx.beginPath();
      lossCtx.moveTo(padding.left, y);
      lossCtx.lineTo(width - padding.right, y);
      lossCtx.stroke();
    }

    if (!lossHistory.length) return;

    const maxLoss = Math.max(1, ...lossHistory);

    lossCtx.beginPath();
    lossHistory.forEach((value, index) => {
      const x =
        padding.left +
        (index / Math.max(1, lossHistory.length - 1)) * chartWidth;

      const y = padding.top + chartHeight - (value / maxLoss) * chartHeight;

      if (index === 0) {
        lossCtx.moveTo(x, y);
      } else {
        lossCtx.lineTo(x, y);
      }
    });

    lossCtx.strokeStyle = "#22d3ee";
    lossCtx.lineWidth = 2.5;
    lossCtx.lineJoin = "round";
    lossCtx.stroke();

    const lastValue = lossHistory[lossHistory.length - 1];

    const lastX = padding.left + chartWidth;
    const lastY =
      padding.top + chartHeight - (lastValue / maxLoss) * chartHeight;

    lossCtx.beginPath();
    lossCtx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    lossCtx.fillStyle = "#ff3d8b";
    lossCtx.fill();
  }

  function updateUI() {
    const accuracy = calculateAccuracy();
    const loss = calculateLoss();

    $(".training-epoch").textContent = epoch;
    $(".training-accuracy").textContent = `${accuracy.toFixed(1)}%`;
    $(".training-loss").textContent = loss.toFixed(4);

    const progress = (epoch / MAX_EPOCHS) * 100;

    $("#training-progress-text").textContent = `${progress.toFixed(0)}%`;
    $("#training-progress-fill").style.width = `${progress}%`;

    drawLossChart();

    if (typeof render === "function") {
      render();
    }
  }

  function finishEpoch() {
    epoch++;

    const loss = calculateLoss();
    lossHistory.push(loss);

    if (lossHistory.length > 250) {
      lossHistory.shift();
    }

    updateUI();
    if (epoch >= MAX_EPOCHS) {
      stopTraining();

      $("#training-status").textContent = "COMPLETED";

      $("#training-feedback").textContent =
        "Training completed! The network has finished all " +
        `${MAX_EPOCHS} epochs. Try another dataset to see how it learns.`;

      return;
    }
    trainingPoints = shufflePoints(neuronState.points);
    sampleIndex = 0;
  }

  function trainigLoop() {
    if (!isTraining) return;

    let processed = 0;

    while (
      processed < SAMPLES_PER_FRAME &&
      sampleIndex < trainingPoints.length
    ) {
      trainOnPoint(trainingPoints[sampleIndex]);
      sampleIndex++;
      processed++;
    }

    if (sampleIndex >= trainingPoints.length) {
      finishEpoch();
    }

    if (isTraining) {
      animationId = requestAnimationFrame(trainigLoop);
    }
  }

  function startTraining() {
    if (isTraining) {
      pauseTraining();
      return;
    }
    if (!neuronState.points.length) {
      $("#training-feedback").textContent =
        "No training data found. Select a dataset first.";
      return;
    }
    if (epoch >= MAX_EPOCHS) {
      $("#training-feedback").textContent =
        "Training is complete. Press Reset to train again.";

      return;
    }
    isTraining = true;

    $("#training-start").textContent = "Pause training";

    $("#training-status").textContent = "TRAINING";
    $("#training-status").classList.add("is-running");

    $("#training-feedback").textContent =
      "The network is learning from the training examples...";

    trainigLoop();
  }

  function pauseTraining() {
    isTraining = false;

    if (animationId !== null) {
      cancelAnimationFrame(animationId);

      animationId = null;
    }

    $("#training-start").textContent = "Resume training";

    $("#training-status").textContent = "PAUSED";
    $("#training-status").classList.remove("is-running");

    $("#training-feedback").textContent =
      "Training paused. You can resume from the current weights.";
  }

  function stopTraining() {
    isTraining = false;

    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    $("#training-start").textContent = "Start training";
    $("#training-status").classList.remove("is-running");
  }

  function resetTraining() {
    stopTraining();

    restoreInitialWeights();

    epoch = 0;
    sampleIndex = 0;

    trainingPoints = shufflePoints(neuronState.points);
    lossHistory = [];

    $("#training-status").textContent = "READY";
    $("#training-start").textContent = "Start training";

    $("#training-feedback").textContent =
      "Network reset. It is ready to learn again.";

    updateUI();
  }

  // learing rate constrol
  $("#learning-rate").addEventListener("input", () => {
    learningRate = Number($("#learning-rate").value);

    $("#learning-rate-value").textContent = learningRate.toFixed(2);
  });
  $("#training-start").addEventListener("click", startTraining);
  $("#training-reset").addEventListener("click", resetTraining);

  const datasetSelector = document.querySelector("#ds, #dataset-selector");

  if (datasetSelector) {
    datasetSelector.addEventListener("click", () => {
      setTimeout(() => {
        resetTraining();
      }, 50);
    });
  }

  saveInitialWeights();

  trainingPoints = shufflePoints(neuronState.points);

  updateUI();

  window.addEventListener("resize", drawLossChart);
})();

// ----------------------------------
// ch5
// (() => {

const COLORS = {
  a: "#ff3d8b",
  b: "#22d3ee",
};

function canvasToPoint(clientX, clientY) {
  const rect = predictCanvas.getBoundingClientRect();

  const px = clientX - rect.left;
  const py = clientY - rect.top;

  return {
    x: (px / rect.width) * 2 - 1,
    y: 1 - (py / rect.height) * 2,
  };
}

function pointToCanvas(point) {
  return {
    x: ((point.x + 1) / 2) * predictState.width,
    y: ((1 - point.y) / 2) * predictState.height,
  };
}

function testPredict(point) {
  const result = networkForwerd(point.x, point.y);
  return {
    probability: result.output,
    class: result.output >= 0.5 ? 1 : 0,
  };
}

function drawDecisionMap() {
  const res = 48;
  const ctx = predictCtx;

  const cellWidth = predictState.width / res;
  const cellHeight = predictState.height / res;

  for (let row = 0; row < res; row++) {
    for (let col = 0; col < res; col++) {
      const x = ((col + 0.5) / res) * 2 - 1;
      const y = 1 - ((row + 0.5) / res) * 2;

      const probability = networkForwerd(x, y).output;

      const opacity = Math.abs(probability - 0.5) * 0.65;

      ctx.fillStyle =
        probability >= 0.5
          ? `rgba(34, 211, 238, ${opacity})`
          : `rgba(255, 61, 139, ${opacity})`;

      ctx.fillRect(
        col * cellWidth,
        row * cellHeight,
        cellWidth + 1,
        cellHeight + 1
      );
    }
  }
}

function drawPredictGrid() {
  const ctx = predictCtx;

  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 1;

  const spacing = 40;

  for (let x = 0; x <= predictState.width; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, predictState.height);
    ctx.stroke();
  }

  for (let y = 0; y <= predictState.height; y += spacing) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(predictState.width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.moveTo(predictState.width / 2, 0);
  ctx.lineTo(predictState.width / 2, predictState.height);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, predictState.height / 2);
  ctx.lineTo(predictState.width, predictState.height / 2);
  ctx.stroke();
}

function drawTestPoints() {
  const ctx = predictCtx;
  for (const point of predictState.points) {
    const position = pointToCanvas(point);

    const prediction = testPredict(point);

    const isCorrect = prediction.class === point.expected;

    const color = point.expected === 0 ? COLORS.a : COLORS.b;

    ctx.beginPath();

    ctx.arc(position.x, position.y, 7, 0, Math.PI * 2);

    ctx.fillStyle = color;
    ctx.fill();

    ctx.lineWidth = isCorrect ? 2 : 3;

    ctx.strokeStyle = isCorrect ? "rgba(255,255,255,0.85)" : "#ffffff";

    ctx.stroke();

    if (!isCorrect) {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(position.x - 11, position.y - 11);
      ctx.lineTo(position.x + 11, position.y + 11);
      ctx.moveTo(position.x + 11, position.y - 11);
      ctx.lineTo(position.x - 11, position.y + 11);
      ctx.stroke();
    }
  }
}

function updatePredictResults() {
  const tot = predictState.points.length;

  const correct = predictState.points.filter((point) => {
    return testPredict(point).class === point.expected;
  }).length;

  const accuracy = tot ? (correct / tot) * 100 : null;

  $("#prediction-total").textContent = tot;
  $("#prediction-correct").textContent = correct;
  $("#prediction-accuracy").textContent =
    accuracy === null ? "—" : `${accuracy.toFixed(1)}%`;

  $("#prediction-count").textContent = `${tot} POINTS`;
}

function addTestPoint(point) {
  const prediction = testPredict(point);

  const testPoint = {
    x: point.x,
    y: point.y,
    expected: predictState.selectedClass,
  };

  predictState.points.push(testPoint);

  const expectedName = testPoint.expected === 0 ? "Class A" : "Class B";

  const predictedName = prediction.class === 0 ? "Class A" : "Class B";

  const probability = (prediction.probability * 100).toFixed(1);
  const isCorrect = prediction.class === testPoint.expected;

  $("#prediction-latest").textContent = isCorrect
    ? `Correct! Expected ${expectedName} and the network predicted ${predictedName}. Confidence: ${probability}%.`
    : `Not quite! Expected ${expectedName}, but the network predicted ${predictedName}. Its Class B probability was ${probability}%.`;

  updatePredictResults();
  render();
}

const classButtons = document.querySelectorAll(".prediction-class");

classButtons.forEach((button) => {
  button.addEventListener("click", () => {
    predictState.selectedClass = Number(button.dataset.testClass);
    classButtons.forEach((item) => {
      const active = item === button;

      item.classList.toggle("active", active);

      item.setAttribute("aria-pressed", String(active));
    });
  });
});

predictCanvas.addEventListener("pointerdown", (event) => {
  const point = canvasToPoint(event.clientX, event.clientY);
  addTestPoint(point);
});

$("#prediction-clear").addEventListener("click", () => {
  predictState.points = [];
  $("#prediction-latest").textContent =
    "Test points cleared. Add new points to test the network again.";

  updatePredictResults();
  render();
});

const predictResizeObserver = new ResizeObserver(() => {
  resizeCanvas(predictCanvas, predictCtx, predictState);
});
predictResizeObserver.observe(predictCanvas);

// })();

// -------/

// ch6



const RANGE = 4;
const RESOLUTION = 45;

let originalWeights = null;

function saveOrginalWeights() {
  originalWeights = {
    weights: networkState.weights.map((row) => [...row]),
    hiddenBiases: [...networkState.hiddenBiases],
    outputWeight: [...networkState.outputWeight],
    outputBias: networkState.outputBias,
  };
}

function restoreOrginaWeights() {
  if (!originalWeights) return;

  networkState.weights = originalWeights.weights.map((row) => [...row]);

  networkState.hiddenBiases = [...originalWeights.hiddenBiases];
  networkState.outputWeight = [...originalWeights.outputWeight];

  networkState.outputBias = originalWeights.outputBias;
}

function calculateLossAt(w1, w2) {
  const oldW1 = networkState.weights[0][0];
  const oldW2 = networkState.weights[0][1];

  networkState.weights[0][0] = w1;
  networkState.weights[0][1] = w2;

  let totalLoss = 0;

  const epsilon = 1e-7;

  for (const point of neuronState.points) {
    const prediction = networkForwerd(point.x, point.y).output;

    const target = Number(point.color ?? point.label ?? point.class ?? point.target);

    const safePrediction = Math.min(1 - epsilon, Math.max(epsilon, prediction));

    totalLoss += -(
      target * Math.log(safePrediction) +
      (1 - target) * Math.log(1 - safePrediction)
    );
  }

  networkState.weights[0][0] = oldW1;
  networkState.weights[0][1] = oldW2;

  return totalLoss / neuronState.points.length;
}

function calculateCurrentLoss() {
  return calculateLossAt(gradientState.x, gradientState.y);
}

/**
 * Generate the loss landscape
 */
function generateSurface() {
  gradientState.surface = [];

  let minimum = Infinity;
  let maximum = -Infinity;

  for (let row = 0; row <= RESOLUTION; row++) {
    const values = [];
    for (let col = 0; col <= RESOLUTION; col++) {
      const x = -RANGE + (col / RESOLUTION) * RANGE * 2;
      const y = RANGE - (row / RESOLUTION) * RANGE * 2;

      const loss = calculateLossAt(x, y);

      values.push(loss);

      minimum = Math.min(minimum, loss);
      maximum = Math.max(maximum, loss);
    }
    gradientState.surface.push(values);
  }
  gradientState.minLoss = minimum;
  gradientState.maxLoss = maximum;
}

function getLossColor(loss) {
  const range = gradientState.maxLoss - gradientState.minLoss || 1;

  const normalized = Math.max(
    0,
    Math.min(1, (loss - gradientState.minLoss) / range)
  );

  const low = [34, 211, 238];
  const high = [255, 61, 139];

  const red = Math.round(low[0] + (high[0] - low[0]) * normalized);

  const green = Math.round(low[1] + (high[1] - low[1]) * normalized);

  const blue = Math.round(low[2] + (high[2] - low[2]) * normalized);

  return `rgb(${red}, ${green}, ${blue})`;
}

function toCanvas(x, y) {
  return {
    x: ((x + RANGE) / (RANGE * 2)) * gradientState.width,
    y: ((RANGE - y) / (RANGE * 2)) * gradientState.height,
  };
}

function toWeight(clientX, clientY) {
  const rect = gradientCanvas.getBoundingClientRect();

  const px = clientX - rect.left;
  const py = clientY - rect.top;

  return {
    x: (px / rect.width) * RANGE * 2 - RANGE,
    y: RANGE - (py / rect.height) * RANGE * 2,
  };
}

function drawSurface() {
  const ctx = gradientCtx;
  const cellWidth = gradientState.width / RESOLUTION;
  const cellHeight = gradientState.height / RESOLUTION;

  for (let row = 0; row < RESOLUTION; row++) {
    for (let col = 0; col < RESOLUTION; col++) {
      const loss = gradientState.surface[row][col];
      ctx.fillStyle = getLossColor(loss);

      ctx.fillRect(
        col * cellWidth,
        row * cellHeight,
        cellWidth + 1,
        cellHeight + 1
      );
    }
  }
}
function drawGradientGrid() {
  const ctx = gradientCtx;

  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 8; i++) {
    const x = (i / 8) * gradientState.width;
    const y = (i / 8) * gradientState.height;

    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, gradientState.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(gradientState.width, y);
    ctx.stroke();
  }
}

function drawGradientPoint() {
  const ctx = gradientCtx;
  const position = toCanvas(gradientState.x, gradientState.y);

  ctx.beginPath();
  ctx.arc(position.x, position.y, 15, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(position.x, position.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.strokeStyle = "#0a0e22";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function updateMetrics() {
  const loss = calculateCurrentLoss();

  $("#gradient-loss").textContent = loss.toFixed(4);
  $("#gradient-steps").textContent = gradientState.steps;

  $("#gradient-position").textContent = `${gradientState.x.toFixed(
    2
  )}, ${gradientState.y.toFixed(2)}`;
}

function calculateGradient() {
  const epsilon = 0.001;

  const lossRight = calculateLossAt(gradientState.x + epsilon, gradientState.y);
  const lossLeft = calculateLossAt(gradientState.x - epsilon, gradientState.y);
  const lossUp = calculateLossAt(gradientState.x, gradientState.y + epsilon);
  const lossDown = calculateLossAt(gradientState.x, gradientState.y - epsilon);

  return {
    dx: (lossRight - lossLeft) / (2 * epsilon),
    dy: (lossUp - lossDown) / (2 * epsilon),
  };
}

function takeStep() {
  const gradient = calculateGradient();
  const previousLoss = calculateCurrentLoss();

  gradientState.x -= gradientState.learningRate * gradient.dx;
  gradientState.y -= gradientState.learningRate * gradient.dy;

  gradientState.x = Math.max(-RANGE, Math.min(RANGE, gradientState.x));
  gradientState.y = Math.max(-RANGE, Math.min(RANGE, gradientState.y));

  gradientState.steps++;

  const newLoss = calculateCurrentLoss();

  if (newLoss < previousLoss) {
    $(".gradient-feedback").textContent =
      `Great! Loss decreased from ${previousLoss.toFixed(4)} ` +
      `to ${newLoss.toFixed(4)}. The point moved towards a ` +
      `lower-loss position.`;
    $(".gradient-status").textContent = "IMPROVING";
    $(".gradient-status").classList.add("is-active");
  } else {
    $(".gradient-feedback").textContent =
      `Loss changed from ${previousLoss.toFixed(4)} ` +
      `to ${newLoss.toFixed(4)}. Try a smaller learning rate ` +
      `if the steps are too large.`;
    $(".gradient-status").textContent = "EXPLORING";
    $(".gradient-status").classList.remove("is-active");
  }
  render();
}

function reset() {
  restoreOrginaWeights();

  gradientState.x = originalWeights.weights[0][0];
  gradientState.y = originalWeights.weights[0][1];

  gradientState.steps = 0;

  generateSurface();

  $(".gradient-status").textContent = "READY";
  $(".gradient-status").classList.remove("is-active");

  $(".gradient-feedback").textContent =
    "Reset complete. The original network weights have been restored.";

  render();
}

gradientCanvas.addEventListener("pointerdown", (event) => {
  gradientState.dragging = true;

  gradientCanvas.setPointerCapture(event.pointerId);

  const position = toWeight(event.clientX, event.clientY);

  gradientState.x = Math.max(-RANGE, Math.min(RANGE, position.x));
  gradientState.y = Math.max(-RANGE, Math.min(RANGE, position.y));

  gradientState.steps = 0;

  $(".gradient-status").textContent = "EXPLORING";

  $(".gradient-feedback").textContent =
    "You moved the weights manually. Observe how the loss changes.";

  render();
});

gradientCanvas.addEventListener("pointermove", (event) => {
  if (!gradientState.dragging) return;

  const position = toWeight(event.clientX, event.clientY);

  gradientState.x = Math.max(-RANGE, Math.min(RANGE, position.x));
  gradientState.y = Math.max(-RANGE, Math.min(RANGE, position.y));

  render();
});

gradientCanvas.addEventListener("pointerup", () => {
  gradientState.dragging = false;
});
gradientCanvas.addEventListener("pointercancel", () => {
  gradientState.dragging = false;
});

$("#gradient-step").addEventListener("click",takeStep)
$("#gradient-reset").addEventListener("click", reset);

$("#gradient-rate").addEventListener("input",()=>{
  gradientState.learningRate = Number($("#gradient-rate").value);
  $("#gradient-rate-value").textContent = gradientState.learningRate.toFixed(2)

})

if (!neuronState.points.length || !networkState.weights.length) {
  $(".gradient-feedback").textContent =
    "Please load a dataset and initialize the neural network first.";

   
}



const gradientResizeObserver = new ResizeObserver(()=>{
  resizeCanvas(gradientCanvas,gradientCtx,gradientState)
})
gradientResizeObserver.observe(gradientCanvas)






// -------

// INIT
window.addEventListener("resize", () => {
  resizeCanvas(canvas, ctx);
  resizeNeuronCanvas();
  resizeCanvas(networkCanvas, networkCtx, networkState);
});

initNetwork();
neuronState.points = generateNuronPoints(state.dataset);
networkState.points = neuronState.points;

selectDataset("blobs");
resizeCanvas(canvas, ctx);
updateNeuronValues();
resizeNeuronCanvas();

resizeCanvas(networkCanvas, networkCtx, networkState);

updatePredictResults();
resizeCanvas(predictCanvas, predictCtx, predictState);

// --
saveOrginalWeights();

gradientState.x = networkState.weights[0][0];
gradientState.y = networkState.weights[0][1];

gradientState.learningRate = Number($("#gradient-rate").value);

generateSurface();
resizeCanvas(gradientCanvas, gradientCtx, gradientState);