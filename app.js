const STORAGE_KEY = "myHealthPwa_v1";

const todayISO = () => new Date().toISOString().slice(0, 10);
const defaultState = {
  profile: {
    heightCm: 175,
    calorieTarget: 1400,
    goalWeightKg: 70,
    proteinTarget: 120,
    carbsTarget: 140,
    fatTarget: 47
  },
  foods: [],
  weights: [{ date: todayISO(), value: 74 }],
  reminder: { enabled: false, time: "20:00", lastShown: "" }
};

let state = loadState();
let installPrompt = null;

const $ = (id) => document.getElementById(id);
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const round1 = (n) => Math.round(n * 10) / 10;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? {
      ...defaultState,
      ...saved,
      profile: { ...defaultState.profile, ...(saved.profile || {}) },
      reminder: { ...defaultState.reminder, ...(saved.reminder || {}) }
    } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function foodsToday() {
  return state.foods.filter(item => item.date === todayISO());
}

function latestWeights() {
  return [...state.weights].sort((a, b) => a.date.localeCompare(b.date));
}

function formatDate(date) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(date);
}

function render() {
  $("todayLabel").textContent = formatDate(new Date());

  const foods = foodsToday();
  const totals = foods.reduce((acc, item) => {
    acc.calories += Number(item.calories) || 0;
    acc.protein += Number(item.protein) || 0;
    acc.carbs += Number(item.carbs) || 0;
    acc.fat += Number(item.fat) || 0;
    return acc;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });

  const target = Number(state.profile.calorieTarget);
  const remaining = Math.max(0, target - totals.calories);
  const percent = clamp(Math.round((totals.calories / target) * 100), 0, 100);

  $("remainingCalories").textContent = remaining.toLocaleString();
  $("eatenCalories").textContent = totals.calories.toLocaleString();
  $("targetCalories").textContent = target.toLocaleString();
  $("caloriePercent").textContent = percent + "%";
  $("calorieRing").style.setProperty("--p", percent + "%");

  $("proteinTotal").textContent = round1(totals.protein);
  $("carbsTotal").textContent = round1(totals.carbs);
  $("fatTotal").textContent = round1(totals.fat);
  $("proteinProgress").max = state.profile.proteinTarget;
  $("proteinProgress").value = totals.protein;
  $("carbsProgress").max = state.profile.carbsTarget;
  $("carbsProgress").value = totals.carbs;
  $("fatProgress").max = state.profile.fatTarget;
  $("fatProgress").value = totals.fat;

  const weights = latestWeights();
  const latest = weights.at(-1)?.value ?? 74;
  const previous = weights.at(-2)?.value ?? latest;
  const change = round1(latest - previous);
  const bmi = latest / ((state.profile.heightCm / 100) ** 2);
  const goalGap = round1(latest - state.profile.goalWeightKg);

  $("currentWeight").textContent = Number(latest).toFixed(1);
  $("weightChange").textContent = change === 0 ? "No change yet" : `${change > 0 ? "+" : ""}${change.toFixed(1)} kg latest change`;
  $("bmiValue").textContent = bmi.toFixed(1);
  $("bmiLabel").textContent = bmi < 18.5 ? "Below healthy range" : bmi < 25 ? "Healthy range" : bmi < 30 ? "Above healthy range" : "High range";
  $("goalWeight").textContent = Number(state.profile.goalWeightKg).toFixed(1);
  $("goalProgress").textContent = goalGap > 0 ? `${goalGap.toFixed(1)} kg to go` : "Goal reached";

  $("heightInput").value = state.profile.heightCm;
  $("calorieTargetInput").value = state.profile.calorieTarget;
  $("goalWeightInput").value = state.profile.goalWeightKg;
  $("reminderEnabled").checked = state.reminder.enabled;
  $("reminderTime").value = state.reminder.time;

  renderFoods(foods);
  drawWeightChart(weights);
}

function renderFoods(foods) {
  const list = $("foodList");
  list.innerHTML = "";
  $("foodEmpty").hidden = foods.length > 0;

  const order = ["Breakfast", "Lunch", "Dinner", "Snack"];
  foods.sort((a, b) => order.indexOf(a.meal) - order.indexOf(b.meal)).forEach(item => {
    const row = document.createElement("article");
    row.className = "food-item";
    row.innerHTML = `
      <div>
        <h4>${escapeHtml(item.name)}</h4>
        <p>${escapeHtml(item.meal)} · P ${round1(item.protein)}g · C ${round1(item.carbs)}g · F ${round1(item.fat)}g</p>
      </div>
      <strong>${Number(item.calories).toLocaleString()} kcal</strong>
      <button class="delete-item" aria-label="Delete ${escapeHtml(item.name)}" data-delete-food="${item.id}">×</button>
    `;
    list.appendChild(row);
  });
}

function drawWeightChart(weights) {
  const canvas = $("weightChart");
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 700;
  const height = 220;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const styles = getComputedStyle(document.documentElement);
  const line = styles.getPropertyValue("--line").trim();
  const accent = styles.getPropertyValue("--accent").trim();
  const ink = styles.getPropertyValue("--ink").trim();
  const muted = styles.getPropertyValue("--muted").trim();

  const pad = { left: 34, right: 12, top: 18, bottom: 30 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = pad.top + (plotH / 3) * i;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  if (!weights.length) return;
  const values = weights.slice(-10).map(w => Number(w.value));
  const labels = weights.slice(-10).map(w => w.date.slice(5));
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const range = max - min;

  ctx.fillStyle = muted;
  ctx.font = "11px system-ui";
  ctx.textAlign = "right";
  ctx.fillText(max.toFixed(1), pad.left - 7, pad.top + 4);
  ctx.fillText(min.toFixed(1), pad.left - 7, pad.top + plotH);

  const points = values.map((value, i) => ({
    x: pad.left + (values.length === 1 ? plotW / 2 : (plotW / (values.length - 1)) * i),
    y: pad.top + plotH - ((value - min) / range) * plotH
  }));

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke();

  points.forEach((p, i) => {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (i === 0 || i === points.length - 1 || points.length <= 5) {
      ctx.fillStyle = ink;
      ctx.font = "10px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], p.x, height - 9);
    }
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[c]));
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function openDialog(id) {
  const dialog = $(id);
  if (dialog.showModal) dialog.showModal();
}

$("addFoodBtn").addEventListener("click", () => openDialog("foodDialog"));
$("addWeightBtn").addEventListener("click", () => {
  $("weightDateInput").value = todayISO();
  $("weightValueInput").value = latestWeights().at(-1)?.value ?? 74;
  openDialog("weightDialog");
});

document.querySelectorAll("[data-close]").forEach(btn => {
  btn.addEventListener("click", () => $(btn.dataset.close).close());
});

$("foodForm").addEventListener("submit", (event) => {
  event.preventDefault();
  state.foods.push({
    id: crypto.randomUUID(),
    date: todayISO(),
    meal: $("mealInput").value,
    name: $("foodNameInput").value.trim(),
    calories: Number($("foodCaloriesInput").value),
    protein: Number($("foodProteinInput").value || 0),
    carbs: Number($("foodCarbsInput").value || 0),
    fat: Number($("foodFatInput").value || 0)
  });
  saveState();
  event.target.reset();
  $("foodProteinInput").value = 0;
  $("foodCarbsInput").value = 0;
  $("foodFatInput").value = 0;
  $("foodDialog").close();
  render();
  showToast("Food added");
});

$("foodList").addEventListener("click", (event) => {
  const id = event.target.dataset.deleteFood;
  if (!id) return;
  state.foods = state.foods.filter(item => item.id !== id);
  saveState();
  render();
  showToast("Food removed");
});

$("weightForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const date = $("weightDateInput").value;
  const value = Number($("weightValueInput").value);
  const existing = state.weights.find(w => w.date === date);
  if (existing) existing.value = value;
  else state.weights.push({ date, value });
  saveState();
  $("weightDialog").close();
  render();
  showToast("Weight saved");
});

["heightInput", "calorieTargetInput", "goalWeightInput"].forEach(id => {
  $(id).addEventListener("change", () => {
    state.profile.heightCm = Number($("heightInput").value);
    state.profile.calorieTarget = Number($("calorieTargetInput").value);
    state.profile.goalWeightKg = Number($("goalWeightInput").value);
    saveState();
    render();
    showToast("Settings updated");
  });
});

$("reminderTime").addEventListener("change", () => {
  state.reminder.time = $("reminderTime").value;
  saveState();
  showToast("Reminder time saved");
});

$("reminderEnabled").addEventListener("change", async () => {
  if ($("reminderEnabled").checked) {
    if (!("Notification" in window)) {
      $("reminderEnabled").checked = false;
      showToast("Notifications are not supported on this browser");
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      $("reminderEnabled").checked = false;
      showToast("Notification permission was not granted");
      return;
    }
  }
  state.reminder.enabled = $("reminderEnabled").checked;
  saveState();
  showToast(state.reminder.enabled ? "Daily reminder enabled" : "Daily reminder disabled");
});

function checkReminder() {
  if (!state.reminder.enabled || Notification.permission !== "granted") return;
  const now = new Date();
  const current = now.toTimeString().slice(0, 5);
  const stamp = todayISO() + "-" + state.reminder.time;
  if (current === state.reminder.time && state.reminder.lastShown !== stamp) {
    const body = "Log today’s food and weight to keep your progress accurate.";
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.ready.then(reg => reg.showNotification("My Health reminder", {
        body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "daily-health-reminder"
      }));
    } else {
      new Notification("My Health reminder", { body });
    }
    state.reminder.lastShown = stamp;
    saveState();
  }
}
setInterval(checkReminder, 30000);
checkReminder();

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `my-health-data-${todayISO()}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Data exported");
});

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Reset all food, weight, and settings data?")) return;
  state = structuredClone(defaultState);
  saveState();
  render();
  showToast("App data reset");
});

document.querySelectorAll(".bottom-nav button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".bottom-nav button").forEach(b => b.classList.remove("active"));
    button.classList.add("active");
    const target = button.dataset.scroll;
    if (target === "top") window.scrollTo({ top: 0, behavior: "smooth" });
    if (target === "food") $("addFoodBtn").scrollIntoView({ behavior: "smooth", block: "center" });
    if (target === "weight") $("weightChart").scrollIntoView({ behavior: "smooth", block: "center" });
    if (target === "settings") $("heightInput").scrollIntoView({ behavior: "smooth", block: "center" });
  });
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  $("installBtn").hidden = false;
});
$("installBtn").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("installBtn").hidden = true;
});

window.addEventListener("resize", () => drawWeightChart(latestWeights()));

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js"));
}

render();
