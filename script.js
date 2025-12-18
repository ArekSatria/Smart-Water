// ===== LOGIN SEDERHANA =====
const APP_USERNAME = "ubd_bermutu";
const APP_PASSWORD = "0123";

function login() {
  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();
  const errorEl = document.getElementById("login-error");

  if (!username || !password) {
    errorEl.textContent = "Username dan password wajib diisi.";
    return;
  }

  if (username === APP_USERNAME && password === APP_PASSWORD) {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("dashboard").classList.remove("hidden");
    errorEl.textContent = "";
  } else {
    errorEl.textContent = "Username atau password salah.";
  }
}

function logout() {
  document.getElementById("dashboard").classList.add("hidden");
  document.getElementById("login-screen").classList.remove("hidden");
}

// ===== GLOBAL STATE =====
let chart;
let histogramChart;
let historyData = [];
let autoRefreshId = null;
let audioCtx = null;
let lastAlertTime = 0;

// ===== FETCH DATA DARI BACKEND =====
async function fetchLatestPh() {
  const statusEl = document.getElementById("connectionStatus");
  const lastUpdateEl = document.getElementById("lastUpdate");

  try {
    statusEl.textContent = "Status: Mengambil data...";
    const res = await fetch(`${API_URL}get_ph.php`);
    const data = await res.json();

    if (!data || !data.ph) {
      statusEl.textContent = "Status: Tidak ada data";
      return;
    }

    const ph = parseFloat(data.ph);
    updatePhCard(ph);

    if (data.waktu) {
      lastUpdateEl.textContent = `Terakhir update: ${data.waktu}`;
    }

    statusEl.textContent = "Status: Online";
  } catch (e) {
    statusEl.textContent = "Status: Gagal mengambil data";
  }
}

async function fetchHistory() {
  try {
    const res = await fetch(`${API_URL}get_ph.php?history=1`);
    const data = await res.json();
    if (Array.isArray(data)) {
      historyData = data;
      applyHistoryFilters();
    }
  } catch (e) {
    // kalau gagal, biarkan saja tanpa memblokir UI
  }
}

// ===== UPDATE UI pH =====
function updatePhCard(ph) {
  const phValueEl = document.getElementById("phValue");
  const phStatusEl = document.getElementById("phStatus");
  const waterStatusEl = document.getElementById("waterStatus");

  phValueEl.textContent = ph.toFixed(2);

  let statusText = "";
  let statusClass = "";

  if (ph >= 6.5 && ph <= 8.5) {
    statusText = "Layak";
    statusClass = "good";
    waterStatusEl.textContent =
      "Air berada dalam rentang aman dan layak digunakan.";
  } else if ((ph >= 6.0 && ph < 6.5) || (ph > 8.5 && ph <= 9.0)) {
    statusText = "Perlu Perhatian";
    statusClass = "warning";
    waterStatusEl.textContent =
      "Nilai pH mendekati batas aman, lakukan pengecekan berkala.";
  } else {
    statusText = "Tidak Layak";
    statusClass = "bad";
    waterStatusEl.textContent =
      "Nilai pH di luar batas aman, air tidak direkomendasikan untuk digunakan.";

    // mainkan notifikasi suara jika kualitas air buruk
    playAlertSound();
  }

  phStatusEl.textContent = statusText;
  phStatusEl.className = `status-pill ${statusClass}`;
}

// ===== RIWAYAT & CHART =====
function applyHistoryFilters() {
  const searchInput = document.getElementById("historySearch");
  const rangeSelect = document.getElementById("historyRange");

  const search = (searchInput?.value || "").toLowerCase();
  const range = parseInt(rangeSelect?.value || "50", 10);

  let filtered = historyData.slice();

  if (search) {
    filtered = filtered.filter((row) => {
      const combined =
        `${row.id} ${row.ph} ${row.kelayakan} ${row.waktu}`.toLowerCase();
      return combined.includes(search);
    });
  }

  const sliced = filtered.slice(0, range);
  initChart(sliced);
  updateStatsAndAnalytics(sliced);
}

function initChart(data) {
  const table = document.getElementById("historyTable");
  table.innerHTML = "";

  const labels = [];
  const values = [];

  data.forEach((row) => {
    labels.unshift(row.waktu);
    values.unshift(parseFloat(row.ph));

    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${row.id}</td>
      <td>${parseFloat(row.ph).toFixed(2)}</td>
      <td>${row.kelayakan}</td>
      <td>${row.waktu}</td>`;
    table.appendChild(tr);
  });

  const ctx = document.getElementById("phChart").getContext("2d");

  if (chart) {
    chart.destroy();
  }

  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Nilai pH",
          data: values,
          borderWidth: 2,
          tension: 0.35,
          borderColor: "#38bdf8",
          pointRadius: 3,
          pointBackgroundColor: "#38bdf8",
          fill: true,
          backgroundColor: "rgba(56, 189, 248, 0.12)",
        },
      ],
    },
    options: {
      scales: {
        x: {
          ticks: {
            color: "#9ca3af",
          },
          grid: {
            color: "rgba(75, 85, 99, 0.3)",
          },
        },
        y: {
          ticks: {
            color: "#9ca3af",
          },
          grid: {
            color: "rgba(75, 85, 99, 0.3)",
          },
        },
      },
      plugins: {
        legend: {
          labels: {
            color: "#e5e7eb",
          },
        },
      },
    },
  });

  // perbarui label range chart
  const chartRangeLabel = document.getElementById("chartRangeLabel");
  if (chartRangeLabel) {
    chartRangeLabel.textContent = `${data.length} pembacaan terakhir (terfilter)`;
  }

  renderHistogram(values);
}

function renderHistogram(values) {
  const ctx = document.getElementById("phHistogram");
  if (!ctx) return;

  const bins = [0, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 14];
  const counts = new Array(bins.length - 1).fill(0);

  values.forEach((v) => {
    for (let i = 0; i < bins.length - 1; i++) {
      if (v >= bins[i] && v < bins[i + 1]) {
        counts[i]++;
        break;
      }
    }
  });

  const labels = [];
  for (let i = 0; i < bins.length - 1; i++) {
    labels.push(`${bins[i]} - ${bins[i + 1]}`);
  }

  if (histogramChart) {
    histogramChart.destroy();
  }

  histogramChart = new Chart(ctx.getContext("2d"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Frekuensi",
          data: counts,
          backgroundColor: "rgba(56, 189, 248, 0.5)",
          borderColor: "#38bdf8",
          borderWidth: 1,
        },
      ],
    },
    options: {
      scales: {
        x: {
          ticks: { color: "#9ca3af", autoSkip: true, maxTicksLimit: 6 },
          grid: { display: false },
        },
        y: {
          ticks: { color: "#9ca3af" },
          grid: { color: "rgba(75, 85, 99, 0.3)" },
        },
      },
      plugins: {
        legend: {
          labels: { color: "#e5e7eb" },
        },
      },
    },
  });
}

function updateStatsAndAnalytics(data) {
  const avgEl = document.getElementById("statAvg");
  const minEl = document.getElementById("statMin");
  const maxEl = document.getElementById("statMax");
  const trendEl = document.getElementById("statTrend");
  const insightEl = document.getElementById("analyticsInsight");

  if (!data.length) {
    if (avgEl) avgEl.textContent = "-";
    if (minEl) minEl.textContent = "-";
    if (maxEl) maxEl.textContent = "-";
    if (trendEl) {
      trendEl.textContent = "-";
      trendEl.className = "trend-pill";
    }
    if (insightEl) {
      insightEl.innerHTML = "<li>Belum ada data riwayat untuk dianalisis.</li>";
    }
    return;
  }

  const values = data.map((d) => parseFloat(d.ph));
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);

  if (avgEl) avgEl.textContent = avg.toFixed(2);
  if (minEl) minEl.textContent = min.toFixed(2);
  if (maxEl) maxEl.textContent = max.toFixed(2);

  let trend = "Stabil";
  let trendClass = "flat";
  if (values.length >= 2) {
    const diff = values[values.length - 1] - values[0];
    if (diff > 0.2) {
      trend = "Cenderung naik";
      trendClass = "up";
    } else if (diff < -0.2) {
      trend = "Cenderung turun";
      trendClass = "down";
    }
  }

  if (trendEl) {
    trendEl.textContent = trend;
    trendEl.className = `trend-pill ${trendClass}`;
  }

  if (insightEl) {
    const last = values[values.length - 1];
    let quality = "aman";
    if (last < 6.5 || last > 8.5) {
      quality = "di luar batas aman";
    }
    insightEl.innerHTML = `
      <li>Rata-rata pH dari ${
        data.length
      } data terakhir adalah <strong>${avg.toFixed(2)}</strong>.</li>
      <li>Nilai pH terakhir tercatat <strong>${last.toFixed(
        2
      )}</strong> (${quality}).</li>
    `;
  }
}

// ===== AUDIO ALERT =====
function playAlertSound() {
  const now = Date.now();
  // cooldown 10 detik supaya tidak terus-terusan bunyi
  if (now - lastAlertTime < 10000) return;
  lastAlertTime = now;

  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const duration = 0.6;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.2,
      audioCtx.currentTime + 0.05
    );
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      audioCtx.currentTime + duration
    );

    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + duration);
  } catch (_) {
    // kalau audio gagal (misalnya diblokir browser), abaikan saja
  }
}

// ===== EXPORT CSV =====
function exportCSV() {
  const rows = document.querySelectorAll("table tr");
  let csv = "";

  rows.forEach((row) => {
    const cols = row.querySelectorAll("td, th");
    const line = [...cols].map((col) => col.innerText).join(",");
    csv += line + "\n";
  });

  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "riwayat_ph.csv";
  a.click();
}

// ===== ALERTS & THRESHOLD =====
function saveThreshold() {
  const minPhInput = document.getElementById("minPh");
  const maxPhInput = document.getElementById("maxPh");
  if (!minPhInput || !maxPhInput) return;

  const min = parseFloat(minPhInput.value);
  const max = parseFloat(maxPhInput.value);

  if (isNaN(min) || isNaN(max) || min >= max) {
    alert("Pastikan nilai minimum dan maksimum valid (min < max).");
    return;
  }

  localStorage.setItem(
    "phThreshold",
    JSON.stringify({
      min,
      max,
    })
  );

  alert("Batas pH berhasil disimpan.");
}

function loadThreshold() {
  const saved = localStorage.getItem("phThreshold");
  if (!saved) return;
  try {
    const { min, max } = JSON.parse(saved);
    const minPhInput = document.getElementById("minPh");
    const maxPhInput = document.getElementById("maxPh");
    if (minPhInput && maxPhInput && !isNaN(min) && !isNaN(max)) {
      minPhInput.value = min;
      maxPhInput.value = max;
    }
  } catch (_) {}
}

// ===== THEME & REFRESH CONTROL =====
function setupThemeToggle() {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;

  let theme = localStorage.getItem("theme");
  if (!theme) {
    // jika belum ada preferensi tersimpan, ikuti preferensi sistem
    const prefersLight =
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: light)").matches;
    theme = prefersLight ? "light" : "dark";
  }

  if (theme === "light") {
    document.body.classList.add("light-theme");
    btn.textContent = "☀️ Light Mode";
  } else {
    document.body.classList.remove("light-theme");
    btn.textContent = "🌙 Dark Mode";
  }

  btn.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-theme");
    const newTheme = isLight ? "light" : "dark";
    localStorage.setItem("theme", newTheme);
    btn.textContent = isLight ? "☀️ Light Mode" : "🌙 Dark Mode";
  });
}

function manualRefresh() {
  fetchLatestPh();
  fetchHistory();
}

function setupAutoRefresh() {
  const checkbox = document.getElementById("autoRefreshToggle");
  if (!checkbox) return;

  function updateInterval() {
    if (autoRefreshId) {
      clearInterval(autoRefreshId);
      autoRefreshId = null;
    }
    if (checkbox.checked) {
      autoRefreshId = setInterval(fetchLatestPh, 15000);
    }
  }

  checkbox.addEventListener("change", updateInterval);
  updateInterval();
}

// ===== NAVIGASI HALAMAN (VIEW) =====
function setupNavigation() {
  const menuItems = document.querySelectorAll(".menu-item[data-view]");
  const titleEl = document.getElementById("pageTitle");
  const subtitleEl = document.getElementById("pageSubtitle");

  const meta = {
    overview: {
      title: "Dashboard Kualitas Air",
      subtitle: "Ringkasan kondisi air dan riwayat pembacaan pH.",
    },
    analytics: {
      title: "Analytics",
      subtitle: "Analisis distribusi nilai pH dan insight otomatis.",
    },
    alerts: {
      title: "Alert & Threshold",
      subtitle: "Atur batas aman pH dan pantau log alert.",
    },
    about: {
      title: "Tentang Sistem",
      subtitle: "Informasi singkat mengenai Smart Water dan koneksi backend.",
    },
  };

  menuItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.getAttribute("data-view");
      if (!view) return;

      document
        .querySelectorAll(".menu-item")
        .forEach((el) => el.classList.remove("active"));
      btn.classList.add("active");

      document
        .querySelectorAll(".view")
        .forEach((el) => el.classList.remove("active-view"));

      const target = document.getElementById(`view-${view}`);
      if (target) target.classList.add("active-view");

      const info = meta[view];
      if (info) {
        if (titleEl) titleEl.textContent = info.title;
        if (subtitleEl) subtitleEl.textContent = info.subtitle;
      }
    });
  });
}

// ===== INISIALISASI SAAT HALAMAN SIAP =====
window.addEventListener("load", () => {
  // setup UI helper
  setupThemeToggle();
  setupAutoRefresh();
  setupNavigation();
  loadThreshold();

  const apiUrlDisplay = document.getElementById("apiUrlDisplay");
  if (apiUrlDisplay && typeof API_URL !== "undefined") {
    apiUrlDisplay.textContent = API_URL;
  }

  // filter riwayat (search & range)
  const searchInput = document.getElementById("historySearch");
  const rangeSelect = document.getElementById("historyRange");
  if (searchInput) {
    searchInput.addEventListener("input", () => applyHistoryFilters());
  }
  if (rangeSelect) {
    rangeSelect.addEventListener("change", () => applyHistoryFilters());
  }

  // Saat pertama kali load, coba ambil data (kalau server PHP aktif)
  if (typeof API_URL !== "undefined") {
    fetchLatestPh();
    fetchHistory();
  }
});
