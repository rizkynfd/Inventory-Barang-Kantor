/**
 * db.js — localStorage Database Layer
 * SIM Inventaris Barang IT
 */

const DB = {
    // ───────────────────────────────────────────────
    // Generic CRUD helpers
    // ───────────────────────────────────────────────
    _get(key) {
        try { return JSON.parse(localStorage.getItem(key)) || []; }
        catch { return []; }
    },
    _set(key, data) {
        localStorage.setItem(key, JSON.stringify(data));
    },
    _id() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    },

    // ───────────────────────────────────────────────
    // USERS
    // ───────────────────────────────────────────────
    getUsers() { return this._get('sim_users'); },
    findUser(u, p) { return this.getUsers().find(x => x.username === u && x.password === p); },
    getUserById(id) { return this.getUsers().find(x => x.id === id); },

    updateUser(id, data) {
        const list = this.getUsers().map(x => x.id === id ? { ...x, ...data } : x);
        this._set('sim_users', list);
    },

    // ───────────────────────────────────────────────
    // BARANG (Assets)
    // ───────────────────────────────────────────────
    getBarang() { return this._get('sim_barang'); },
    getBarangById(id) { return this.getBarang().find(x => x.id === id); },

    addBarang(data) {
        const list = this.getBarang();
        const item = { ...data, id: this._id(), createdAt: new Date().toISOString() };
        list.push(item);
        this._set('sim_barang', list);
        return item;
    },

    updateBarang(id, data) {
        const list = this.getBarang().map(x => x.id === id ? { ...x, ...data, updatedAt: new Date().toISOString() } : x);
        this._set('sim_barang', list);
    },

    deleteBarang(id) {
        // Soft delete: set status to 'Dihapus'
        this.updateBarang(id, { status: 'Dihapus' });
    },

    // ───────────────────────────────────────────────
    // PEMINJAMAN (Borrowing)
    // ───────────────────────────────────────────────
    getPeminjaman() { return this._get('sim_peminjaman'); },
    getPeminjamanById(id) { return this.getPeminjaman().find(x => x.id === id); },

    getPeminjamanByUser(userId) {
        return this.getPeminjaman().filter(x => x.userId === userId);
    },

    getPeminjamanByBarang(barangId) {
        return this.getPeminjaman().filter(x => x.barangId === barangId);
    },

    getActivePeminjaman() {
        return this.getPeminjaman().filter(x => x.status === 'Disetujui' && !x.returnedAt);
    },

    getPendingPeminjaman() {
        return this.getPeminjaman().filter(x => x.status === 'Pending');
    },

    addPeminjaman(data) {
        const list = this.getPeminjaman();
        const item = {
            ...data,
            id: this._id(),
            status: 'Pending',
            createdAt: new Date().toISOString()
        };
        list.push(item);
        this._set('sim_peminjaman', list);
        return item;
    },

    updatePeminjaman(id, data) {
        const list = this.getPeminjaman().map(x => x.id === id ? { ...x, ...data, updatedAt: new Date().toISOString() } : x);
        this._set('sim_peminjaman', list);
    },

    approvePeminjaman(id, adminNote, adminId) {
        this.updatePeminjaman(id, {
            status: 'Disetujui',
            adminNote,
            approvedBy: adminId,
            approvedAt: new Date().toISOString()
        });
        // Update barang status
        const p = this.getPeminjamanById(id);
        if (p) this.updateBarang(p.barangId, { status: 'Dipinjam', currentHolder: p.userId });
    },

    rejectPeminjaman(id, adminNote, adminId) {
        this.updatePeminjaman(id, {
            status: 'Ditolak',
            adminNote,
            rejectedBy: adminId,
            rejectedAt: new Date().toISOString()
        });
    },

    returnReqPeminjaman(id) {
        this.updatePeminjaman(id, {
            staffReturned: true,
            staffReturnedAt: new Date().toISOString()
        });
    },

    returnPeminjaman(id, kondisiAkhir, adminId) {
        const p = this.getPeminjamanById(id);
        this.updatePeminjaman(id, {
            status: 'Dikembalikan',
            kondisiAkhir,
            returnedBy: adminId,
            returnedAt: new Date().toISOString()
        });
        // Update barang back to available
        if (p) {
            this.updateBarang(p.barangId, {
                status: 'Tersedia',
                kondisi: kondisiAkhir,
                currentHolder: null
            });
        }
    },

    // ───────────────────────────────────────────────
    // DASHBOARD STATS
    // ───────────────────────────────────────────────
    getStats() {
        const barang = this.getBarang().filter(x => x.status !== 'Dihapus');
        const peminjaman = this.getPeminjaman();

        let tersedia = 0, dipinjam = 0, rusak = 0;
        barang.forEach(b => {
            if (b.status === 'Dipinjam') dipinjam++;
            else if (b.kondisi === 'Rusak') rusak++;
            else if (b.status === 'Tersedia') tersedia++;
        });

        return {
            totalAset: barang.length,
            tersedia,
            dipinjam,
            rusak,
            pending: peminjaman.filter(x => x.status === 'Pending').length,
            totalPinjam: peminjaman.filter(x => x.status === 'Disetujui' || x.status === 'Dikembalikan').length,
        };
    },

    // Barang yang jatuh tempo dalam N hari ke depan
    getJatuhTempo(days = 3) {
        const now = new Date();
        const limit = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        return this.getActivePeminjaman().filter(p => {
            const est = new Date(p.estimasiKembali);
            return est <= limit && est >= now;
        });
    },

    // Barang terlambat dikembalikan
    getTerlambat() {
        const now = new Date();
        return this.getActivePeminjaman().filter(p => {
            return new Date(p.estimasiKembali) < now;
        });
    },

    // Peminjaman per bulan (6 bulan terakhir)
    getPeminjamanPerBulan() {
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push({
                label: d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' }),
                year: d.getFullYear(),
                month: d.getMonth()
            });
        }
        const peminjaman = this.getPeminjaman();
        return months.map(m => ({
            label: m.label,
            count: peminjaman.filter(p => {
                const d = new Date(p.createdAt);
                return d.getFullYear() === m.year && d.getMonth() === m.month;
            }).length
        }));
    },

    // ───────────────────────────────────────────────
    // SEED DATA
    // ───────────────────────────────────────────────
    seed() {
        // Only seed if empty
        if (this.getUsers().length > 0) return;

        // Default users
        this._set('sim_users', [
            { id: 'u1', username: 'admin', password: 'admin123', name: 'Admin IT', role: 'admin', email: 'admin@perusahaan.com', department: 'IT' },
            { id: 'u2', username: 'staff', password: 'staff123', name: 'Budi Santoso', role: 'staff', email: 'budi@perusahaan.com', department: 'Marketing' },
            { id: 'u3', username: 'manager', password: 'manager123', name: 'Sari Dewi', role: 'manager', email: 'sari@perusahaan.com', department: 'Management' },
            { id: 'u4', username: 'staff2', password: 'staff123', name: 'Andi Firmansyah', role: 'staff', email: 'andi@perusahaan.com', department: 'Finance' },
            { id: 'u5', username: 'staff3', password: 'staff123', name: 'Citra Wulandari', role: 'staff', email: 'citra@perusahaan.com', department: 'HR' },
        ]);

        // Sample assets
        const barangData = [
            { kodeAset: 'IT-LPT-001', nama: 'Laptop Dell Latitude 5520', kategori: 'Laptop', merek: 'Dell', spesifikasi: 'Intel Core i7-1165G7, RAM 16GB, SSD 512GB, 15.6" FHD', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Ruang IT', harga: 18500000, tanggalBeli: '2023-01-15', foto: '', currentHolder: null },
            { kodeAset: 'IT-LPT-002', nama: 'Laptop Lenovo ThinkPad E14', kategori: 'Laptop', merek: 'Lenovo', spesifikasi: 'AMD Ryzen 5 5500U, RAM 8GB, SSD 256GB, 14" FHD', kondisi: 'Baik', status: 'Dipinjam', lokasi: 'Ruang IT', harga: 12000000, tanggalBeli: '2023-03-20', foto: '', currentHolder: 'u2' },
            { kodeAset: 'IT-MON-001', nama: 'Monitor LG 24" IPS', kategori: 'Monitor', merek: 'LG', spesifikasi: '24" IPS, 1920x1080, 75Hz, HDMI/VGA', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Ruang IT', harga: 2800000, tanggalBeli: '2022-06-10', foto: '', currentHolder: null },
            { kodeAset: 'IT-MON-002', nama: 'Monitor Samsung 27" Curved', kategori: 'Monitor', merek: 'Samsung', spesifikasi: '27" VA Curved, 1920x1080, 144Hz, HDMI/DP', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Ruang IT', harga: 4200000, tanggalBeli: '2023-07-05', foto: '', currentHolder: null },
            { kodeAset: 'IT-KBL-001', nama: 'Kabel HDMI 3m', kategori: 'Kabel', merek: 'Ugreen', spesifikasi: 'HDMI 2.0, 4K@60Hz, 3 meter', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Laci IT', harga: 150000, tanggalBeli: '2023-01-01', foto: '', currentHolder: null },
            { kodeAset: 'IT-KBL-002', nama: 'Kabel USB-C to HDMI', kategori: 'Kabel', merek: 'Anker', spesifikasi: 'USB-C to HDMI, 4K support, 1.8 meter', kondisi: 'Baik', status: 'Dipinjam', lokasi: 'Laci IT', harga: 250000, tanggalBeli: '2023-05-15', foto: '', currentHolder: 'u4' },
            { kodeAset: 'IT-PRJ-001', nama: 'Proyektor Epson EB-X51', kategori: 'Proyektor', merek: 'Epson', spesifikasi: '3800 Lumens, XGA, HDMI/VGA, Throw Ratio 1.48-1.77', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Ruang Meeting', harga: 8500000, tanggalBeli: '2022-09-01', foto: '', currentHolder: null },
            { kodeAset: 'IT-PRJ-002', nama: 'Proyektor BenQ MX528', kategori: 'Proyektor', merek: 'BenQ', spesifikasi: '3300 Lumens, XGA 1024×768, HDMI/VGA', kondisi: 'Rusak', status: 'Rusak', lokasi: 'Gudang', harga: 5500000, tanggalBeli: '2021-03-15', foto: '', currentHolder: null },
            { kodeAset: 'IT-MSE-001', nama: 'Mouse Wireless Logitech M330', kategori: 'Mouse', merek: 'Logitech', spesifikasi: 'Wireless 2.4GHz, 1000 DPI, Silent Click', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Laci IT', harga: 320000, tanggalBeli: '2023-08-10', foto: '', currentHolder: null },
            { kodeAset: 'IT-KYB-001', nama: 'Keyboard Mechanical Keychron K2', kategori: 'Keyboard', merek: 'Keychron', spesifikasi: 'TKL, Bluetooth/USB, Brown Switch, Backlit', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Laci IT', harga: 1100000, tanggalBeli: '2023-09-20', foto: '', currentHolder: null },
            { kodeAset: 'IT-HDD-001', nama: 'HDD External Seagate 1TB', kategori: 'Storage', merek: 'Seagate', spesifikasi: '1TB, USB 3.0, 5400 RPM', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Laci IT', harga: 750000, tanggalBeli: '2022-11-05', foto: '', currentHolder: null },
            { kodeAset: 'IT-HUB-001', nama: 'USB Hub 7-Port Ugreen', kategori: 'Aksesoris', merek: 'Ugreen', spesifikasi: 'USB 3.0 x4, USB 2.0 x3, with Power Adapter', kondisi: 'Baik', status: 'Tersedia', lokasi: 'Laci IT', harga: 450000, tanggalBeli: '2023-04-12', foto: '', currentHolder: null },
        ];

        const now = new Date();
        const barangList = barangData.map((b, i) => ({
            ...b,
            id: 'b' + (i + 1),
            createdAt: new Date(now.getTime() - (12 - i) * 24 * 60 * 60 * 1000).toISOString()
        }));
        this._set('sim_barang', barangList);

        // Sample peminjaman
        const yesterday = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString();
        const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
        const tomorrow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000).toISOString();
        const past1 = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000).toISOString();
        const past2 = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString();

        this._set('sim_peminjaman', [
            {
                id: 'p1', userId: 'u2', barangId: 'b2', status: 'Disetujui',
                tanggalPinjam: lastWeek, estimasiKembali: tomorrow,
                keperluan: 'Presentasi client di luar kantor',
                adminNote: 'Dijaga dengan baik ya, laptop ini baru.',
                approvedBy: 'u1', approvedAt: lastWeek,
                createdAt: lastWeek
            },
            {
                id: 'p2', userId: 'u4', barangId: 'b6', status: 'Disetujui',
                tanggalPinjam: yesterday, estimasiKembali: nextWeek,
                keperluan: 'Koneksi laptop ke TV ruang meeting untuk presentasi bulanan',
                adminNote: 'Ok, silakan.',
                approvedBy: 'u1', approvedAt: yesterday,
                createdAt: yesterday
            },
            {
                id: 'p3', userId: 'u5', barangId: 'b1', status: 'Pending',
                tanggalPinjam: now.toISOString(), estimasiKembali: nextWeek,
                keperluan: 'Training online selama seminggu, butuh laptop tambahan',
                createdAt: now.toISOString()
            },
            {
                id: 'p4', userId: 'u4', barangId: 'b7', status: 'Dikembalikan',
                tanggalPinjam: past1, estimasiKembali: past2,
                keperluan: 'Presentasi manajemen di ruang aula',
                adminNote: 'Silakan.',
                approvedBy: 'u1', approvedAt: past1,
                kondisiAkhir: 'Baik',
                returnedBy: 'u1', returnedAt: past2,
                createdAt: past1
            },
            {
                id: 'p5', userId: 'u2', barangId: 'b9', status: 'Ditolak',
                tanggalPinjam: yesterday, estimasiKembali: nextWeek,
                keperluan: 'Keperluan pribadi di rumah',
                adminNote: 'Maaf, peminjaman hanya untuk keperluan kerja kantor.',
                rejectedBy: 'u1', rejectedAt: yesterday,
                createdAt: yesterday
            },
        ]);
    }
};

// Auto-seed on load
DB.seed();
