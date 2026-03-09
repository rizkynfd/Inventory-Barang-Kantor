
Auth.guard(['admin']);
initSidebar();
setActiveNav();
Notifications.init();

let allBarang = [];
let filteredBarang = [];
let currentPage = 1;
const itemsPerPage = 10;
let kategoriChoices, kondisiChoices, statusChoices;

document.addEventListener('DOMContentLoaded', () => {
    try {
        // Initialize Choices.js
        if (typeof Choices !== 'undefined') {
            kategoriChoices = new Choices('#f-kategori', {
                searchEnabled: true,
                itemSelectText: '',
                shouldSort: false,
                placeholderValue: 'Pilih Kategori'
            });
            kondisiChoices = new Choices('#f-kondisi', {
                searchEnabled: false,
                itemSelectText: '',
                shouldSort: false
            });
            statusChoices = new Choices('#f-status', {
                searchEnabled: false,
                itemSelectText: '',
                shouldSort: false
            });
        }
    } catch (e) { console.error("Choices error:", e); }

    try {
        // Initialize Flatpickr
        if (typeof flatpickr !== 'undefined') {
            flatpickr("#f-tgl", {
                locale: "id",
                dateFormat: "Y-m-d",
                allowInput: true
            });
        }
    } catch (e) { console.error("Flatpickr error:", e); }
});

function getCatBadge(kat) {
    const map = {
        'Laptop': 'cat-laptop', 'Monitor': 'cat-monitor',
        'Kabel': 'cat-kabel', 'Mouse': 'cat-mouse'
    };
    return `<span class="cat-badge ${map[kat] || 'cat-default'}">${kat}</span>`;
}
function getStatBadge(s) {
    const map = { 'Tersedia': 'stat-tersedia', 'Dipinjam': 'stat-dipinjam', 'Rusak': 'stat-rusak' };
    return `<span class="stat-badge ${map[s] || 'stat-default'}">${s}</span>`;
}

function loadTable() {
    allBarang = DB.getBarang().filter(x => x.status !== 'Dihapus');
    applyFilter();
}

function renderTable(list) {
    const body = document.getElementById('tbl-body');
    const totalItems = list.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
    const currentList = list.slice(startIndex, endIndex);

    if (totalItems === 0) {
        body.innerHTML = `<tr><td colspan="12" style="text-align:center;padding:32px;color:var(--text-muted)">Tidak ada data barang.</td></tr>`;
        renderPagination(0, 0, 0, 1);
        return;
    }

    body.innerHTML = currentList.map((b, i) => `
                <tr>
                    <td>${i + 1}</td>
                    <td style="font-weight:500">${b.nama}</td>
                    <td>${getCatBadge(b.kategori)}</td>
                    <td>${b.kodeAset}</td>
                    <td>${b.merek || '—'}</td>
                    <td style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${b.spesifikasi || ''}">${b.spesifikasi || '—'}</td>
                    <td>${getStatBadge(b.status === 'Dipinjam' ? 'Dipinjam' : b.kondisi === 'Rusak' ? 'Rusak' : b.status)}</td>
                    <td>${b.lokasi || '—'}</td>
                    <td>${b.foto ? `<img src="${b.foto}" class="foto-thumb">` : '<div class="foto-placeholder"></div>'}</td>
                    <td>${b.tanggalBeli ? new Date(b.tanggalBeli).toLocaleDateString('id-ID') : '—'}</td>
                    <td>${b.harga ? formatCurrency(b.harga) : '—'}</td>
                    <td>
                        <div style="display:flex;gap:4px">
                            <button class="btn-aksi-edit" onclick="openEditModal('${b.id}')" title="Edit"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
                            <button class="btn-aksi-del" onclick="deleteBarang('${b.id}')" title="Hapus"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
                        </div>
                    </td>
                </tr>`).join('');

    renderPagination(startIndex + 1, endIndex, totalItems, totalPages);
}

function renderPagination(start, end, total, totalPages) {
    const container = document.getElementById('pagination-container');
    if (!container) return;

    if (total === 0) {
        container.innerHTML = '';
        return;
    }

    let pagesHtml = '';
    for (let p = 1; p <= totalPages; p++) {
        // simple logic to show adjacent pages
        if (p === 1 || p === totalPages || (p >= currentPage - 1 && p <= currentPage + 1)) {
            pagesHtml += `<button class="page-btn ${p === currentPage ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`;
        } else if (p === currentPage - 2 || p === currentPage + 2) {
            pagesHtml += `<span style="color:#94a3b8;margin:0 4px">...</span>`;
        }
    }

    container.innerHTML = `
                <div class="pagination-info">Menampilkan <span>${start}-${end}</span> dari <span>${total}</span> data</div>
                <div class="pagination-controls">
                    <button class="page-btn" onclick="goToPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>Prev</button>
                    ${pagesHtml}
                    <button class="page-btn" onclick="goToPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
                </div>
            `;
}

function goToPage(page) {
    currentPage = page;
    renderTable(filteredBarang);
}

function loadPengajuan() {
    const pending = DB.getPendingPeminjaman();
    const body = document.getElementById('tbl-pengajuan-body');
    const badge = document.getElementById('badge-pengajuan-count');

    if (badge) badge.innerHTML = pending.length > 0 ? `<span class="action-badge-count">${pending.length}</span>` : '';

    if (pending.length === 0) {
        body.innerHTML = `<tr><td colspan="7" class="empty-state">
                    <span class="empty-icon">📋</span>
                    <p class="empty-text">Tidak ada pengajuan yang perlu diproses</p>
                </td></tr>`;
        return;
    }
    body.innerHTML = pending.map((p, i) => {
        const user = DB.getUserById(p.userId);
        const barang = DB.getBarangById(p.barangId);
        const initial = user?.name ? user.name.charAt(0).toUpperCase() : '?';

        return `
                <tr>
                    <td>${i + 1}</td>
                    <td>
                        <div class="user-meta">
                            <div class="user-initial">${initial}</div>
                            <div>
                                <div class="item-name">${user?.name || '—'}</div>
                                <div class="date-text">${user?.department || '—'}</div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <div class="item-name">${barang?.nama || '—'}</div>
                        <div class="date-text">${barang?.kodeAset || ''}</div>
                    </td>
                    <td style="max-width:150px;white-space:normal;font-size:0.75rem;color:#475569;" title="${p.keperluan || ''}">
                        ${p.keperluan || '—'}
                    </td>
                    <td>
                        <div class="item-name">${formatDateShort(p.tanggalPinjam)}</div>
                        <div class="date-text">s/d ${formatDateShort(p.estimasiKembali)}</div>
                    </td>
                    <td class="date-text">${p.createdAt ? new Date(p.createdAt).toLocaleString('id-ID') : '—'}</td>
                    <td>
                        <div class="note-input-wrap">
                            <input type="text" placeholder="Tulis Catatan..." id="note-${p.id}" value="${p.adminNote || ''}" />
                            <button onclick="saveNote('${p.id}')" style="background:none;border:none;cursor:pointer;font-size:0.75rem" title="Simpan Catatan">💾</button>
                        </div>
                    </td>
                    <td>
                        <div class="btn-group">
                            <button class="btn-action btn-approve-sm" onclick="approvePeminjaman('${p.id}')">Setuju</button>
                            <button class="btn-action btn-reject-sm" onclick="rejectPeminjaman('${p.id}')">Tolak</button>
                        </div>
                    </td>
                </tr>`;
    }).join('');
}

function applyFilter() {
    const searchInput = document.getElementById('table-search');
    const q = searchInput ? searchInput.value.toLowerCase() : '';
    filteredBarang = allBarang.filter(b =>
        [b.nama, b.kodeAset, b.merek, b.spesifikasi].join(' ').toLowerCase().includes(q)
    );
    currentPage = 1; // Reset to page 1 on filter
    renderTable(filteredBarang);
}

function openAddModal() {
    document.getElementById('modal-title').textContent = 'Tambah Barang Baru';
    document.getElementById('form-barang').reset();
    document.getElementById('edit-id').value = '';

    if (kategoriChoices) kategoriChoices.setChoiceByValue('');
    if (kondisiChoices) kondisiChoices.setChoiceByValue('Baik');
    if (statusChoices) statusChoices.setChoiceByValue('Tersedia');

    // Reset file input UI
    const fileDisplay = document.getElementById('file-name-display');
    if (fileDisplay) fileDisplay.textContent = 'Drag and Drop';
    document.getElementById('img-preview').style.display = 'none';
    document.getElementById('img-preview').src = '';

    openModal('modal-barang');
}

function openEditModal(id) {
    const b = DB.getBarangById(id);
    if (!b) return;
    document.getElementById('modal-title').textContent = 'Edit Barang';
    document.getElementById('edit-id').value = id;
    document.getElementById('f-kode').value = b.kodeAset;
    document.getElementById('f-nama').value = b.nama;

    if (kategoriChoices) kategoriChoices.setChoiceByValue(b.kategori);
    else document.getElementById('f-kategori').value = b.kategori;

    document.getElementById('f-merek').value = b.merek || '';

    if (kondisiChoices) kondisiChoices.setChoiceByValue(b.kondisi);
    else document.getElementById('f-kondisi').value = b.kondisi;

    document.getElementById('f-spek').value = b.spesifikasi || '';
    document.getElementById('f-lokasi').value = b.lokasi || '';

    const rawStatus = b.status === 'Dipinjam' ? 'Tersedia' : b.status;
    if (statusChoices) statusChoices.setChoiceByValue(rawStatus);
    else document.getElementById('f-status').value = rawStatus;

    document.getElementById('f-tgl').value = b.tanggalBeli || '';
    document.getElementById('f-harga').value = b.harga || '';

    // Reset file input UI
    const fileDisplay = document.getElementById('file-name-display');
    if (fileDisplay) fileDisplay.textContent = 'Drag and Drop';
    const prev = document.getElementById('img-preview');
    if (b.foto) { prev.src = b.foto; prev.style.display = 'block'; }
    else prev.style.display = 'none';
    openModal('modal-barang');
}

function saveBarang(e) {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const fotoInput = document.getElementById('f-foto');
    const existingFoto = id ? (DB.getBarangById(id)?.foto || '') : '';
    const reader = new FileReader();
    const doSave = (fotoData) => {
        const data = {
            kodeAset: document.getElementById('f-kode').value.trim(),
            nama: document.getElementById('f-nama').value.trim(),
            kategori: document.getElementById('f-kategori').value,
            merek: document.getElementById('f-merek').value.trim(),
            kondisi: document.getElementById('f-kondisi').value,
            spesifikasi: document.getElementById('f-spek').value.trim(),
            lokasi: document.getElementById('f-lokasi').value.trim(),
            status: document.getElementById('f-status').value,
            tanggalBeli: document.getElementById('f-tgl').value,
            harga: parseFloat(document.getElementById('f-harga').value) || 0,
            foto: fotoData
        };
        if (id) { DB.updateBarang(id, data); showToast('Data barang diperbarui!', 'success'); }
        else { DB.addBarang(data); showToast('Barang ditambahkan!', 'success'); }
        closeModal('modal-barang');
        loadTable();
    };
    if (fotoInput.files[0]) { reader.onload = e => doSave(e.target.result); reader.readAsDataURL(fotoInput.files[0]); }
    else doSave(existingFoto);
}

function deleteBarang(id) {
    const b = DB.getBarangById(id);
    if (!b) return;
    if (b.status === 'Dipinjam') { showToast('Barang sedang dipinjam, tidak bisa dihapus!', 'error'); return; }
    confirmAction(`Yakin ingin menghapus <strong>"${b.nama}"</strong>?`, () => {
        DB.deleteBarang(id); showToast('Barang dihapus.', 'success'); loadTable();
    });
}

function saveNote(id) {
    const note = document.getElementById('note-' + id)?.value || '';
    const peminjaman = DB.getPeminjaman().find(p => p.id === id);
    if (peminjaman) {
        DB.updatePeminjaman(id, { ...peminjaman, adminNote: note });
        showToast('Catatan disimpan.', 'success');
    }
}

function approvePeminjaman(id) {
    const noteInput = document.getElementById('note-' + id);
    const note = noteInput ? noteInput.value.trim() : '';
    DB.approvePeminjaman(id, note, Auth.getSession()?.id);
    showToast('Pengajuan disetujui.', 'success');
    loadPengajuan();
    loadTable();
}

// --- Drag and Drop Logic ---
const dropZone = document.getElementById('file-label');
const fileInput = document.getElementById('f-foto');
const fileNameDisplay = document.getElementById('file-name-display');
const imgPreview = document.getElementById('img-preview');

// Prevent default drag behaviors
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
    document.body.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

// Highlight drop zone when item is dragged over it
['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
});

// Handle dropped files
dropZone.addEventListener('drop', handleDrop, false);

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;

    if (files && files.length > 0) {
        fileInput.files = files; // Assign files to input
        updateFileDisplay();
    }
}

// Handle manual file selection
fileInput.addEventListener('change', updateFileDisplay);

function updateFileDisplay() {
    if (fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        fileNameDisplay.textContent = file.name;
        previewImage(fileInput, imgPreview);
    } else {
        fileNameDisplay.textContent = 'Drag and Drop';
        imgPreview.style.display = 'none';
        imgPreview.src = '';
    }
}

function rejectPeminjaman(id) {
    const noteInput = document.getElementById('note-' + id);
    const note = noteInput ? noteInput.value.trim() : '';
    if (!note) {
        showToast('Mohon isi catatan admin sebagai alasan penolakan.', 'error');
        if (noteInput) noteInput.focus();
        return;
    }
    DB.rejectPeminjaman(id, note, Auth.getSession()?.id);
    showToast('Pengajuan ditolak.', 'success');
    loadPengajuan();
}

// PENGEMBALIAN LOGIC
let currentReturnId = null;

document.getElementById('kondisi-akhir').addEventListener('change', function () {
    document.getElementById('kondisi-warning').style.display = this.value === 'Rusak' ? 'block' : 'none';
});

function loadPengembalian() {
    const active = DB.getPeminjaman().filter(p => p.status === 'Disetujui' && p.staffReturned && !p.returnedAt);
    active.sort((a, b) => new Date(a.estimasiKembali) - new Date(b.estimasiKembali));

    const body = document.getElementById('tbl-pengembalian-body');
    const badge = document.getElementById('badge-pengembalian-count');

    if (badge) badge.innerHTML = active.length > 0 ? `<span class="action-badge-count" style="background:#2563eb">${active.length}</span>` : '';

    if (active.length === 0) {
        body.innerHTML = `<tr><td colspan="6" class="empty-state">
                    <span class="empty-icon">📦</span>
                    <p class="empty-text">Semua barang telah dikembalikan</p>
                </td></tr>`;
        return;
    }
    body.innerHTML = active.map(p => {
        const barang = DB.getBarangById(p.barangId);
        const user = DB.getUserById(p.userId);
        const initial = user?.name ? user.name.charAt(0).toUpperCase() : '?';

        const now = new Date();
        const estDate = new Date(p.estimasiKembali);
        now.setHours(0, 0, 0, 0);
        estDate.setHours(0, 0, 0, 0);
        const diffTime = estDate.getTime() - now.getTime();
        const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        let daysBadge;
        if (days < 0) daysBadge = `<span style="background:#fee2e2;color:#dc2626;padding:4px 8px;border-radius:6px;font-weight:600">Terlambat ${Math.abs(days)} hari</span>`;
        else if (days === 0) daysBadge = `<span style="background:#fef3c7;color:#d97706;padding:4px 8px;border-radius:6px;font-weight:600">Hari ini!</span>`;
        else if (days <= 2) daysBadge = `<span style="background:#fef3c7;color:#d97706;padding:4px 8px;border-radius:6px;font-weight:600">${days} hari lagi</span>`;
        else daysBadge = `<span style="background:#f0fdf4;color:#16a34a;padding:4px 8px;border-radius:6px;font-weight:600">${days} hari lagi</span>`;

        return `<tr>
                    <td>
                        <div class="item-name">${barang?.nama || '—'}</div>
                        <div class="date-text">${barang?.kodeAset || ''}</div>
                    </td>
                    <td>
                        <div class="user-meta">
                            <div class="user-initial">${initial}</div>
                            <div class="item-name">${user?.name || '—'}</div>
                        </div>
                    </td>
                    <td class="date-text">${user?.department || '—'}</td>
                    <td>
                        <div class="item-name">${formatDateShort(p.tanggalPinjam)}</div>
                        <div class="date-text">s/d ${formatDateShort(p.estimasiKembali)}</div>
                    </td>
                    <td>${daysBadge}</td>
                    <td>
                        <button class="btn-action btn-confirm-sm" onclick="openReturn('${p.id}')">📥 Konfirmasi Terima</button>
                    </td>
                </tr>`;
    }).join('');
}

function openReturn(id) {
    currentReturnId = id;
    const p = DB.getPeminjamanById(id);
    const barang = DB.getBarangById(p.barangId);
    const user = DB.getUserById(p.userId);
    document.getElementById('return-info').innerHTML = `
            <strong>Barang:</strong> ${barang?.nama || '—'} <span style="font-size:0.75rem">(${barang?.kodeAset || ''})</span><br>
            <strong>Peminjam:</strong> ${user?.name || '—'} — ${user?.department || ''}<br>
            <strong>Dipinjam sejak:</strong> ${formatDateShort(p.tanggalPinjam)}<br>
            <strong>Estimasi kembali:</strong> ${formatDateShort(p.estimasiKembali)}
            `;
    document.getElementById('kondisi-akhir').value = 'Baik';
    document.getElementById('kondisi-warning').style.display = 'none';
    openModal('modal-return');
}

function doReturn() {
    const kondisi = document.getElementById('kondisi-akhir').value;
    DB.returnPeminjaman(currentReturnId, kondisi, Auth.getSession().id);
    closeModal('modal-return');
    showToast(`Pengembalian dikonfirmasi! Kondisi: ${kondisi}`, kondisi === 'Rusak' ? 'warning' : 'success');
    loadPengembalian();
    loadTable();
}

loadTable();
loadPengajuan();
loadPengembalian();
