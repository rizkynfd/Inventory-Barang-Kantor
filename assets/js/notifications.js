/**
 * notifications.js — Admin Notification System
 * SIM Inventaris Barang IT
 */

const Notifications = (() => {
    const READ_KEY = 'sim_notif_read';

    function getReadIds() {
        try { return JSON.parse(localStorage.getItem(READ_KEY)) || []; }
        catch { return []; }
    }
    function saveReadIds(ids) {
        localStorage.setItem(READ_KEY, JSON.stringify(ids));
    }

    /** Get root path relative to current page */
    function getAppRoot() {
        const path = window.location.pathname.replace(/\\/g, '/');
        // If path is just / or /index.html, depth is 0. If /admin/dash.html, depth is 1.
        // We look for how many segments are after the base dir.
        // For simplicity, we check if we are inside a subfolder.
        if (path.includes('/admin/') || path.includes('/manager/') || path.includes('/staff/')) {
            return '../';
        }
        return './';
    }

    /** Get page URL for a notification type */
    function getNotifUrl(notif) {
        const session = typeof Auth !== 'undefined' ? Auth.getSession() : null;
        const role = session ? session.role : 'admin';
        const root = getAppRoot();

        if (role === 'admin') {
            const base = root + 'admin/';
            switch (notif.type) {
                case 'request': return base + 'master-barang.html';
                case 'return': return base + 'master-barang.html';
                default: return base + 'dashboard.html';
            }
        } else if (role === 'manager') {
            const base = root + 'manager/';
            switch (notif.type) {
                case 'report': return base + 'laporan.html';
                case 'rusak': return base + 'dashboard.html';
                case 'terlambat_parah': return base + 'dashboard.html';
                default: return base + 'dashboard.html';
            }
        } else {
            // Staff
            const base = root + 'staff/';
            switch (notif.type) {
                case 'approved': return base + 'riwayat.html';
                case 'rejected': return base + 'riwayat.html';
                case 'verified_return': return base + 'riwayat.html';
                default: return base + 'dashboard.html';
            }
        }
    }

    /** Generate notifications based on role */
    function generate() {
        const session = typeof Auth !== 'undefined' ? Auth.getSession() : null;
        if (!session) return [];

        let peminjaman = DB.getPeminjaman();
        const notifs = [];
        const role = session.role;

        // If staff, only show their own
        if (role === 'staff') {
            peminjaman = peminjaman.filter(p => p.userId === session.id);
        }

        peminjaman.forEach(p => {
            const userName = (() => { const u = DB.getUserById(p.userId); return u ? u.name : 'Seseorang'; })();
            const barangName = (() => { const b = DB.getBarangById(p.barangId); return b ? b.nama : 'Barang'; })();

            if (role === 'admin') {
                if (p.status === 'Pending') {
                    notifs.push({
                        id: 'pinjam-' + p.id,
                        message: `${userName} mengajukan peminjaman ${barangName}`,
                        time: p.createdAt || p.tanggalPinjam,
                        type: 'request',
                        refId: p.id,
                    });
                }
                if (p.status === 'Dikembalikan' && p.returnedAt) {
                    notifs.push({
                        id: 'kembali-' + p.id,
                        message: `${userName} mengembalikan ${barangName}`,
                        time: p.returnedAt,
                        type: 'return',
                        refId: p.id,
                    });
                }
            } else {
                // Staff / Manager (Personal loans) + Manager systemic checks
                if (p.userId === session.id) {
                    if (p.status === 'Disetujui' && !p.returnedAt && p.updatedAt) {
                        notifs.push({
                            id: 'acc-' + p.id,
                            message: `Pengajuan pinjam ${barangName} telah disetujui.`,
                            time: p.updatedAt,
                            type: 'approved',
                            refId: p.id,
                        });
                    }
                    if (p.status === 'Ditolak') {
                        notifs.push({
                            id: 'tolak-' + p.id,
                            message: `Pengajuan pinjam ${barangName} ditolak oleh Admin.`,
                            time: p.updatedAt || p.createdAt,
                            type: 'rejected',
                            refId: p.id,
                        });
                    }
                }

                if (p.status === 'Dikembalikan' && p.returnedAt) {
                    notifs.push({
                        id: 'verif-' + p.id,
                        message: `Pengembalian ${barangName} berhasil divalidasi.`,
                        time: p.returnedAt,
                        type: 'verified_return',
                        refId: p.id,
                    });

                    // TAMBAHAN: Manager melihat jika dikembalikan rusak
                    if (role === 'manager' && p.kondisiAkhir === 'Rusak' && p.userId !== session.id) {
                        notifs.push({
                            id: 'rusak-kembali-' + p.id,
                            message: `⚠️ Laporan Kerusakan: ${barangName} dikembalikan dalam kondisi rusak oleh ${userName}.`,
                            time: p.returnedAt,
                            type: 'rusak',
                            refId: p.id,
                        });
                    }
                }
                if (p.status === 'Disetujui' && !p.returnedAt) {
                    const days = Math.ceil((new Date(p.estimasiKembali) - new Date()) / 86400000);

                    // Notifikasi pinjaman pribadi untuk staff/manager
                    if (p.userId === session.id && days >= -5 && days <= 3) {
                        notifs.push({
                            id: 'tempo-' + p.id,
                            message: `Masa pinjam ${barangName} ${days < 0 ? 'SUDAH LEWAT ' + Math.abs(days) + ' HARI!' : days === 0 ? 'habis hari ini!' : 'tinggal ' + days + ' hari lagi.'}`,
                            time: p.estimasiKembali,
                            type: 'warning',
                            refId: p.id,
                        });
                    }

                    // TAMBAHAN: Manager melihat semua yang terlambat parah (>3 hari)
                    if (role === 'manager' && days < -3 && p.userId !== session.id) {
                        notifs.push({
                            id: 'parah-' + p.id,
                            message: `⏰ SLA ALARM: ${userName} terlambat mengembalikan ${barangName} selama ${Math.abs(days)} hari!`,
                            time: p.estimasiKembali,
                            type: 'terlambat_parah',
                            refId: p.id,
                        });
                    }
                }
            }
        });

        // TAMBAHAN: Manager melihat laporan masuk dari Admin
        if (role === 'manager') {
            try {
                const laporan = JSON.parse(localStorage.getItem('sim_riwayat_laporan')) || [];
                laporan.forEach((lap, idx) => {
                    notifs.push({
                        id: 'lap-' + idx + '-' + lap.dikirimPada,
                        message: `📊 Laporan baru masuk dari Admin: Periode ${lap.dari} s.d. ${lap.sampai}`,
                        time: lap.dikirimPada,
                        type: 'report',
                        refId: idx,
                    });
                });
            } catch (e) { console.error('Error parsing laporan for notifications', e); }
        }

        // Sort newest first
        notifs.sort((a, b) => new Date(b.time) - new Date(a.time));
        return notifs;
    }

    function formatNotifTime(isoStr) {
        if (!isoStr) return '—';
        const d = new Date(isoStr);
        const now = new Date();
        const diffMs = now - d;
        const diffMin = Math.floor(diffMs / 60000);
        const pad = n => String(n).padStart(2, '0');

        if (diffMs < 60000) return 'Baru saja';
        if (diffMin < 60) return `${diffMin} mnt lalu`;
        const diffH = Math.floor(diffMin / 60);
        if (diffH < 24) return `Today, ${pad(d.getHours())}.${pad(d.getMinutes())}`;

        const day = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
        return day;
    }

    function markAllRead(notifs) {
        saveReadIds(notifs.map(n => n.id));
        renderBadge(0);
        renderDropdown(notifs, true);
    }

    function markRead(id) {
        const ids = getReadIds();
        if (!ids.includes(id)) { ids.push(id); saveReadIds(ids); }
    }

    function renderBadge(count) {
        const badge = document.getElementById('notif-badge');
        if (!badge) return;
        if (count > 0) {
            badge.textContent = count > 99 ? '99+' : count;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    const typeIcon = {
        request: { icon: '📋', color: '#016F35', label: 'Pengajuan' },
        return: { icon: '📦', color: '#2563eb', label: 'Pengembalian' },
        warning: { icon: '⏰', color: '#d97706', label: 'Jatuh Tempo' },
        rejected: { icon: '❌', color: '#dc2626', label: 'Ditolak' },
        approved: { icon: '✅', color: '#16a34a', label: 'Disetujui' },
        verified_return: { icon: '✨', color: '#8b5cf6', label: 'Validasi' },
        barang: { icon: '🗂️', color: '#7c3aed', label: 'Data Barang' },
        report: { icon: '📊', color: '#0ea5e9', label: 'Laporan Masuk' },
        rusak: { icon: '⚠️', color: '#ef4444', label: 'Laporan Kerusakan' },
        terlambat_parah: { icon: '⏰', color: '#ea580c', label: 'SLA Pelanggaran' },
    };

    function renderDropdown(notifs, allRead = false) {
        const panel = document.getElementById('notif-panel');
        if (!panel) return;
        const readIds = allRead ? notifs.map(n => n.id) : getReadIds();
        const unreadCount = notifs.filter(n => !readIds.includes(n.id)).length;
        renderBadge(unreadCount);

        const items = notifs.slice(0, 8).map(n => {
            const isRead = readIds.includes(n.id);
            const url = getNotifUrl(n);
            return `
            <div class="notif-item ${isRead ? 'read' : 'unread'}" data-id="${n.id}" data-url="${url}" onclick="Notifications._clickItem(this)">
                <div class="notif-content">
                    <div class="notif-msg">${n.message}</div>
                    <div class="notif-time">${formatNotifTime(n.time)}</div>
                </div>
            </div>`;
        }).join('');

        // detect full-notif page URL
        const root = getAppRoot();
        const session = typeof Auth !== 'undefined' ? Auth.getSession() : null;
        const role = session ? session.role : 'admin';
        const allNotifsUrl = (role === 'admin') ? root + 'admin/notifications.html' : '#'; // only admin has list page currently

        // Hide footer if not admin (since we don't have personal notif page yet for others)
        const footerStyle = (role === 'admin') ? '' : 'display:none';

        panel.innerHTML = `
            <div class="notif-header">
                <span class="notif-title">Notification</span>
                <span class="notif-mark-all" onclick="Notifications.markAll()">Mark all as read</span>
            </div>
            <div class="notif-list">
                ${items || '<div style="padding:20px;text-align:center;color:#9ca3af;font-size:.8rem">Tidak ada notifikasi</div>'}
            </div>
            <div class="notif-footer" style="${footerStyle}" onclick="window.location.href='${allNotifsUrl}'">
                View All Notifications
            </div>
        `;
    }

    function init() {
        // Inject styles
        if (!document.getElementById('notif-style')) {
            const style = document.createElement('style');
            style.id = 'notif-style';
            style.textContent = `
                .notif-bell-wrap {
                    position: relative; display: inline-flex; align-items: center;
                }
                .notif-bell-btn {
                    background: #F6F6F6; border: none; border-radius: 12px;
                    width: 44px; height: 44px; cursor: pointer;
                    display: flex; align-items: center; justify-content: center;
                    position: relative;
                    transition: all .2s;
                }
                .notif-bell-btn:hover { background: #f0f0f0; transform: translateY(-1px); }
                #notif-badge {
                    position: absolute; top: 4px; right: 4px;
                    background: #EA3030; color: white;
                    font-size: .65rem; font-weight: 700;
                    border-radius: 5px; padding: 1px 5px;
                    min-width: 14px; height: 14px;
                    display: flex; align-items: center; justify-content: center;
                    font-family: 'Inter', sans-serif;
                    line-height: 1; z-index: 1;
                    border: 1.5px solid white;
                }
                #notif-panel {
                    position: absolute; top: calc(100% + 12px); right: 0;
                    width: 320px; background: white;
                    border-radius: 14px; box-shadow: 0 10px 40px rgba(0,0,0,0.12);
                    z-index: 999; display: none;
                    font-family: 'Inter', sans-serif;
                    overflow: hidden;
                    border: 1px solid rgba(0,0,0,0.05);
                }
                #notif-panel.open { display: block; animation: notifFadeIn 0.2s ease-out; }
                @keyframes notifFadeIn {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .notif-header {
                    display: flex; justify-content: space-between; align-items: center;
                    padding: 16px 20px; border-bottom: 1px solid #f1f5f9;
                }
                .notif-title {
                    font-size: 1.1rem; font-weight: 700; color: #000;
                }
                .notif-mark-all {
                    font-size: .85rem; color: #016F35; cursor: pointer;
                    font-weight: 500;
                }
                .notif-mark-all:hover { text-decoration: underline; }
                
                .notif-list {
                    max-height: 340px; overflow-y: auto;
                    scrollbar-width: thin; scrollbar-color: #e2e8f0 transparent;
                }
                .notif-list::-webkit-scrollbar { width: 5px; }
                .notif-list::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
                
                .notif-item {
                    padding: 14px 20px; cursor: pointer;
                    transition: background .2s; border-bottom: 1px solid #f8fafc;
                }
                .notif-item.unread { background: #016f3514; }
                .notif-item:hover { background: #f9fafb; }
                .notif-item:last-child { border-bottom: none; }
                
                .notif-content { flex: 1; min-width: 0; }
                .notif-msg {
                    font-size: .875rem; font-weight: 500; color: #4b5563;
                    line-height: 1.5; margin-bottom: 4px;
                }
                .notif-item.unread .notif-msg { color: #374151; font-weight: 600; }
                .notif-time {
                    font-size: .75rem; font-weight: 400; color: #9ca3af;
                }
                
                .notif-footer {
                    padding: 16px; text-align: center;
                    font-size: .9rem; font-weight: 600; color: #016F35;
                    cursor: pointer; transition: background .2s;
                    border-top: 1px solid #f1f5f9;
                }
                .notif-footer:hover { background: #f8fafc; }
            `;
            document.head.appendChild(style);
        }

        // Inject bell button into slot
        const target = document.getElementById('topbar-notif-slot');
        if (target) {
            target.innerHTML = `
                <div class="notif-bell-wrap" id="notif-wrap">
                    <button class="notif-bell-btn" id="notif-bell" onclick="Notifications.toggle()" title="Notifikasi">
                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                        </svg>
                        <span id="notif-badge" style="display:none">0</span>
                    </button>
                    <div id="notif-panel"></div>
                </div>`;
        }

        const notifs = generate();
        renderDropdown(notifs);

        // Close on outside click
        document.addEventListener('click', e => {
            const wrap = document.getElementById('notif-wrap');
            if (wrap && !wrap.contains(e.target)) {
                const panel = document.getElementById('notif-panel');
                if (panel) panel.classList.remove('open');
            }
        });
    }

    function toggle() {
        const panel = document.getElementById('notif-panel');
        if (!panel) return;
        const isOpen = panel.classList.toggle('open');
        if (isOpen) {
            const notifs = generate();
            renderDropdown(notifs);
        }
    }

    function _clickItem(el) {
        const id = el.dataset.id;
        const url = el.dataset.url;
        markRead(id);
        if (url) window.location.href = url;
    }

    return {
        init,
        toggle,
        generate,
        formatNotifTime,
        getReadIds,
        markRead,
        _clickItem,
        markAll() { markAllRead(generate()); },
        viewAll() {
            const root = getAppRoot();
            window.location.href = root + 'admin/notifications.html';
        }
    };
})();
