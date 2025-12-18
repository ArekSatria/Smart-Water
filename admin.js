let adminData = [];

async function loadAdminData() {
  try {
    const rangeSelect = document.getElementById("adminRange");
    const limit = parseInt(rangeSelect?.value || "50", 10);
    const res = await fetch(`${API_URL}get_ph.php?history=1&limit=${limit}`);
    const data = await res.json();
    if (Array.isArray(data)) {
      adminData = data;
      renderAdminTable();
    }
  } catch (e) {
    alert("Gagal memuat data dari server.");
  }
}

function renderAdminTable() {
  const tbody = document.getElementById("adminTable");
  const searchInput = document.getElementById("adminSearch");
  if (!tbody) return;

  const search = (searchInput?.value || "").toLowerCase();
  tbody.innerHTML = "";

  adminData
    .filter((row) => {
      if (!search) return true;
      const combined = `${row.id} ${row.ph} ${row.kelayakan} ${row.waktu}`.toLowerCase();
      return combined.includes(search);
    })
    .forEach((row) => {
      const tr = document.createElement("tr");
      tr.dataset.id = row.id;
      tr.innerHTML = `
        <td>${row.id}</td>
        <td><input type="number" step="0.01" class="admin-ph-input" value="${parseFloat(
          row.ph
        ).toFixed(2)}" /></td>
        <td>${row.kelayakan}</td>
        <td>${row.waktu}</td>
        <td>
          <button class="btn small-btn secondary-btn" onclick="adminSave(${row.id})">Simpan</button>
          <button class="btn small-btn" onclick="adminDelete(${row.id})">Hapus</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
}

async function adminSave(id) {
  const rowEl = document.querySelector(`tr[data-id="${id}"]`);
  if (!rowEl) return;
  const input = rowEl.querySelector(".admin-ph-input");
  if (!input) return;

  const newPh = parseFloat(input.value);
  if (isNaN(newPh)) {
    alert("Nilai pH tidak valid.");
    return;
  }

  try {
    const formData = new FormData();
    formData.append("action", "update");
    formData.append("id", String(id));
    formData.append("ph", String(newPh));

    const res = await fetch(`${API_URL}manage_ph.php`, {
      method: "POST",
      body: formData,
    });
    const text = await res.text();
    if (text.trim() === "OK") {
      await loadAdminData();
    } else {
      alert("Gagal menyimpan perubahan: " + text);
    }
  } catch (e) {
    alert("Terjadi kesalahan saat menyimpan.");
  }
}

async function adminDelete(id) {
  if (!confirm("Yakin ingin menghapus data ini?")) return;

  try {
    const formData = new FormData();
    formData.append("action", "delete");
    formData.append("id", String(id));

    const res = await fetch(`${API_URL}manage_ph.php`, {
      method: "POST",
      body: formData,
    });
    const text = await res.text();
    if (text.trim() === "OK") {
      adminData = adminData.filter((row) => String(row.id) !== String(id));
      renderAdminTable();
    } else {
      alert("Gagal menghapus data: " + text);
    }
  } catch (e) {
    alert("Terjadi kesalahan saat menghapus.");
  }
}

window.addEventListener("load", () => {
  const searchInput = document.getElementById("adminSearch");
  const rangeSelect = document.getElementById("adminRange");
  if (searchInput) {
    searchInput.addEventListener("input", renderAdminTable);
  }
  if (rangeSelect) {
    rangeSelect.addEventListener("change", loadAdminData);
  }

  if (typeof API_URL !== "undefined") {
    loadAdminData();
  }
});


