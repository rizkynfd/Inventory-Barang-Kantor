/**
 * auth.js — Authentication & Session Management
 * SIM Inventaris Barang IT
 */

const Auth = {
    SESSION_KEY: 'sim_session',

    // Save session after login
    login(user) {
        sessionStorage.setItem(this.SESSION_KEY, JSON.stringify({
            id: user.id,
            name: user.name,
            username: user.username,
            role: user.role,
            email: user.email,
            department: user.department,
            loginAt: new Date().toISOString()
        }));
    },

    // Get current session
    getSession() {
        try { return JSON.parse(sessionStorage.getItem(this.SESSION_KEY)); }
        catch { return null; }
    },

    // Check if logged in
    isLoggedIn() {
        return !!this.getSession();
    },

    // Get current user role
    getRole() {
        const s = this.getSession();
        return s ? s.role : null;
    },

    // Logout
    logout() {
        sessionStorage.removeItem(this.SESSION_KEY);
        window.location.href = rootPath() + 'index.html';
    },

    // Guard: redirect if not logged in or wrong role
    // roles: array of allowed roles e.g. ['admin'] or ['admin','manager']
    guard(roles) {
        const session = this.getSession();
        if (!session) {
            window.location.href = rootPath() + 'index.html';
            return false;
        }
        if (roles && roles.length > 0 && !roles.includes(session.role)) {
            // Redirect to their own dashboard
            this.redirectToDashboard(session.role);
            return false;
        }
        return true;
    },

    // Redirect to role dashboard
    redirectToDashboard(role) {
        const root = rootPath();
        switch (role) {
            case 'admin': window.location.href = root + 'admin/dashboard.html'; break;
            case 'staff': window.location.href = root + 'staff/dashboard.html'; break;
            case 'manager': window.location.href = root + 'manager/dashboard.html'; break;
            default: window.location.href = root + 'index.html';
        }
    }
};

// Helper to get relative root path (handles subdirectories)
function rootPath() {
    const path = window.location.pathname;
    const depth = (path.match(/\//g) || []).length - 1;
    return depth > 0 ? '../'.repeat(depth) : './';
}

// Inject user info into navbar if element exists
function initNavbar() {
    const session = Auth.getSession();
    if (!session) return;

    const nameEl = document.getElementById('nav-user-name');
    const roleEl = document.getElementById('nav-user-role');
    const avatarEl = document.getElementById('nav-user-avatar');
    const deptEl = document.getElementById('nav-user-dept');

    if (nameEl) nameEl.textContent = session.name;
    if (roleEl) {
        const roleMap = { admin: 'Admin IT', staff: 'Staff/Karyawan', manager: 'Manager' };
        roleEl.textContent = roleMap[session.role] || session.role;
    }
    if (avatarEl) avatarEl.textContent = session.name.charAt(0).toUpperCase();
    if (deptEl) deptEl.textContent = session.department || '';

    // Pending badge
    const pendingBadge = document.getElementById('pending-badge');
    if (pendingBadge && session.role === 'admin') {
        const count = DB.getPendingPeminjaman().length;
        if (count > 0) {
            pendingBadge.textContent = count;
            pendingBadge.style.display = 'inline-flex';
        }
    }
}

// Global logout handler
function handleLogoutLink(e) {
    if (e) e.preventDefault();
    Auth.logout();
}
