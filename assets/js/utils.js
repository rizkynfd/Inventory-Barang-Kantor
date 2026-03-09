/**
 * utils.js — Utility Functions
 * SIM Inventaris Barang IT
 */

// ──────────────────────────────────────────────────────
// FORMAT HELPERS
// ──────────────────────────────────────────────────────

function formatDate(isoStr, opts = {}) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return d.toLocaleDateString('id-ID', {
        day: '2-digit', month: 'long', year: 'numeric',
        ...opts
    });
}

function formatDateShort(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(isoStr) {
    if (!isoStr) return '—';
    const d = new Date(isoStr);
    return d.toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

function formatCurrency(amount) {
    if (amount === null || amount === undefined) return '—';
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount);
}

function daysDiff(isoStr) {
    if (!isoStr) return null;
    const diff = new Date(isoStr) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// ──────────────────────────────────────────────────────
// STATUS BADGES
// ──────────────────────────────────────────────────────

function statusBadge(status) {
    const map = {
        'Tersedia': 'badge-success',
        'Dipinjam': 'badge-warning',
        'Rusak': 'badge-danger',
        'Dihapus': 'badge-dark',
        'Pending': 'badge-info',
        'Disetujui': 'badge-success',
        'Dikembalikan': 'badge-secondary',
        'Ditolak': 'badge-danger',
        'Baik': 'badge-success',
        'Cukup': 'badge-warning',
    };
    const cls = map[status] || 'badge-secondary';
    return `<span class="badge ${cls}">${status}</span>`;
}

function kondisiBadge(kondisi) {
    return statusBadge(kondisi);
}

// ──────────────────────────────────────────────────────
// TOAST NOTIFICATIONS
// ──────────────────────────────────────────────────────

function showToast(message, type = 'success', duration = 3500) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    toast.innerHTML = `
    <span class="toast-icon">${icons[type] || '✓'}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">×</button>
  `;
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, duration);
}

// ──────────────────────────────────────────────────────
// MODAL HELPERS
// ──────────────────────────────────────────────────────

function openModal(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.add('active'); document.body.style.overflow = 'hidden'; }
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) { el.classList.remove('active'); document.body.style.overflow = ''; }
}

// Close modal on backdrop click
document.addEventListener('click', e => {
    if (e.target.classList.contains('modal')) closeModal(e.target.id);
});

// ──────────────────────────────────────────────────────
// TABLE HELPERS
// ──────────────────────────────────────────────────────

function emptyRow(colspan, msg = 'Tidak ada data.') {
    return `<tr><td colspan="${colspan}" class="text-center text-muted py-4">${msg}</td></tr>`;
}

function getUserName(userId) {
    const u = DB.getUserById(userId);
    return u ? u.name : 'Unknown';
}

function getBarangName(barangId) {
    const b = DB.getBarangById(barangId);
    return b ? b.nama : 'Unknown';
}

// ──────────────────────────────────────────────────────
// EXPORT EXCEL (SheetJS)
// ──────────────────────────────────────────────────────

function exportToExcel(data, filename, sheetName = 'Sheet1') {
    if (typeof XLSX === 'undefined') {
        showToast('Library Excel belum termuat. Coba refresh halaman.', 'error');
        return;
    }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, filename + '.xlsx');
    showToast('File Excel berhasil diunduh!', 'success');
}

// ──────────────────────────────────────────────────────
// EXPORT PDF (jsPDF + AutoTable)
// ──────────────────────────────────────────────────────

function exportToPDF(title, headers, rows, filename) {
    if (typeof window.jspdf === 'undefined' && typeof jsPDF === 'undefined') {
        showToast('Library PDF belum termuat. Coba refresh halaman.', 'error');
        return;
    }
    const { jsPDF } = window.jspdf || window;
    const doc = new jsPDF({ orientation: 'landscape' });

    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text(title, 14, 20);
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Digenerate: ${formatDateTime(new Date().toISOString())}`, 14, 27);

    doc.autoTable({
        head: [headers],
        body: rows,
        startY: 32,
        styles: { fontSize: 9, cellPadding: 4, lineColor: [224, 224, 224], lineWidth: 0.1 },
        headStyles: { fillColor: [1, 111, 53], textColor: 255, fontStyle: 'bold', halign: 'left' },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        margin: { top: 30 }
    });

    doc.save(filename + '.pdf');
    showToast('File PDF berhasil diunduh!', 'success');
}

// ──────────────────────────────────────────────────────
// IMAGE PREVIEW
// ──────────────────────────────────────────────────────

function previewImage(inputEl, previewEl) {
    const file = inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => { previewEl.src = e.target.result; previewEl.style.display = 'block'; };
    reader.readAsDataURL(file);
}

// ──────────────────────────────────────────────────────
// SEARCH / FILTER
// ──────────────────────────────────────────────────────

function filterTable(tableId, query) {
    const table = document.getElementById(tableId);
    if (!table) return;
    const rows = table.querySelectorAll('tbody tr');
    const q = query.toLowerCase();
    rows.forEach(row => {
        row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
}

// Debounce helper
function debounce(fn, delay = 300) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); };
}

// ──────────────────────────────────────────────────────
// CONFIRM DIALOG
// ──────────────────────────────────────────────────────

function confirmAction(message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';
    overlay.innerHTML = `
    <div class="confirm-box">
      <div class="confirm-icon">⚠️</div>
      <p class="confirm-msg">${message}</p>
      <div class="confirm-actions">
        <button class="btn btn-ghost" id="confirm-cancel">Batal</button>
        <button class="btn btn-danger" id="confirm-ok">Ya, Lanjutkan</button>
      </div>
    </div>
  `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));
    overlay.querySelector('#confirm-cancel').onclick = () => { overlay.remove(); };
    overlay.querySelector('#confirm-ok').onclick = () => { overlay.remove(); onConfirm(); };
}

// ──────────────────────────────────────────────────────
// SIDEBAR TOGGLE (mobile)
// ──────────────────────────────────────────────────────

function initSidebar() {
    const toggler = document.getElementById('sidebar-toggler');
    const sidebar = document.getElementById('sidebar');
    if (toggler && sidebar) {
        toggler.onclick = () => sidebar.classList.toggle('open');
    }
}

// ──────────────────────────────────────────────────────
// ACTIVE NAV LINK
// ──────────────────────────────────────────────────────

function setActiveNav() {
    const current = window.location.pathname.split('/').pop();
    document.querySelectorAll('.nav-link').forEach(link => {
        const href = link.getAttribute('href') || '';
        if (href.includes(current)) link.classList.add('active');
    });
}

// ──────────────────────────────────────────────────────
// GLOBAL SEARCH
// ──────────────────────────────────────────────────────
function initGlobalSearch() {
    const searchInputs = document.querySelectorAll('.global-search-input');
    if (!searchInputs.length) return;

    searchInputs.forEach(input => {
        const wrapper = input.closest('.search-wrapper') || input.parentElement;
        wrapper.style.position = 'relative';

        const dropdown = document.createElement('div');
        dropdown.className = 'search-preview-dropdown';
        wrapper.appendChild(dropdown);

        const KATEGORI_EMOJI = {
            Laptop: '💻', Monitor: '🖥️', Kabel: '🔌', Proyektor: '📽️',
            Mouse: '🖱️', Keyboard: '⌨️', Storage: '💾', Aksesoris: '🔧', Lainnya: '📦'
        };

        const executeSearch = debounce((e) => {
            const q = e.target.value.toLowerCase().trim();
            if (!q) {
                dropdown.classList.remove('active');
                return;
            }

            const allBarang = DB.getBarang().filter(b => b.status === 'Tersedia');
            const filtered = allBarang.filter(b =>
                (b.nama && b.nama.toLowerCase().includes(q)) ||
                (b.kodeAset && b.kodeAset.toLowerCase().includes(q)) ||
                (b.kategori && b.kategori.toLowerCase().includes(q))
            ).slice(0, 5); // show top 5

            if (filtered.length === 0) {
                dropdown.innerHTML = '<div class="search-preview-empty">Barang tidak ditemukan atau sedang tidak tersedia.</div>';
            } else {
                dropdown.innerHTML = filtered.map(b => `
                    <a href="data-barang.html?pinjam=${b.id}" class="search-preview-item">
                        <div class="search-preview-icon">${KATEGORI_EMOJI[b.kategori] || '📦'}</div>
                        <div class="search-preview-info">
                            <div class="search-preview-name">${b.nama}</div>
                            <div class="search-preview-meta">${b.kodeAset} &bull; ${b.kategori}</div>
                        </div>
                    </a>
                `).join('');

                dropdown.innerHTML += `
                    <a href="data-barang.html?q=${encodeURIComponent(q)}" class="search-preview-item" style="justify-content:center; color: var(--primary); font-weight: 600; font-size: 0.85rem; background: var(--bg);">
                        Lihat semua hasil pencarian &rarr;
                    </a>
                `;
            }
            dropdown.classList.add('active');
        }, 200);

        input.addEventListener('input', executeSearch);
        input.addEventListener('focus', executeSearch);

        document.addEventListener('click', (e) => {
            if (!wrapper.contains(e.target)) {
                dropdown.classList.remove('active');
            }
        });
    });
}
