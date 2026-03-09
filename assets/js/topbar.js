/**
 * topbar.js — Global Topbar Logic (Search & Clock)
 * SIM Inventaris Barang IT
 */

const Topbar = {
    init() {
        this.initClock();
        this.initSearch();
    },

    /* ── Live Clock ── */
    initClock() {
        const timeEl = document.getElementById('topbar-time');
        if (!timeEl) return;

        const update = () => {
            const now = new Date();
            const pad = n => String(n).padStart(2, '0');
            const d = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
            const t = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            timeEl.textContent = `Time: ${d} - ${t}`;
        };

        update();
        setInterval(update, 1000);
    },

    /* ── Live Search ── */
    initSearch() {
        const wrapper = document.querySelector('.search-wrapper');
        if (!wrapper) return;

        const input = wrapper.querySelector('input');
        const dropdown = wrapper.querySelector('.search-dropdown');
        if (!input || !dropdown) return;

        input.addEventListener('input', (e) => {
            const q = e.target.value.trim();
            if (!q) {
                dropdown.classList.remove('active');
                dropdown.innerHTML = '';
                return;
            }

            const allBarang = DB.getBarang().filter(b => b.status !== 'Dihapus');
            const results = allBarang.filter(b =>
                b.nama.toLowerCase().includes(q.toLowerCase()) ||
                (b.kodeAset && b.kodeAset.toLowerCase().includes(q.toLowerCase()))
            ).slice(0, 6);

            if (results.length === 0) {
                dropdown.innerHTML = '<div class="search-result-empty">Tidak ada barang ditemukan</div>';
            } else {
                dropdown.innerHTML = results.map(b => {
                    const imgHtml = b.foto
                        ? `<img class="search-result-thumb" src="${b.foto}" alt="${b.nama}" />`
                        : `<div class="search-result-thumb-placeholder">?</div>`;

                    // Path correction if in subfolder
                    const basePath = window.location.pathname.includes('/admin/') ? '' : 'admin/';

                    return `<a class="search-result-item" href="${basePath}master-barang.html">
                        ${imgHtml}
                        <span class="search-result-name">${b.nama}</span>
                    </a>`;
                }).join('');
            }
            dropdown.classList.add('active');
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', e => {
            if (!e.target.closest('.search-wrapper')) {
                dropdown.classList.remove('active');
            }
        });
    }
};

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', () => Topbar.init());
