// Shared constants and helpers
const PARTS_LIST = [
  "RSC", "RSC w/ Print", "Partition SL", "Partition LS", "Partition SS",
  "Partition Center", "Partition Left", "Partition Right", "Die-Cutted Pad",
  "Die-Cutted Box", "Die-Cutted Box w/ Print", "Pallet Base", "Pallet Cover",
  "Pallet Footings", "Pallet Footings Cover", "Others"
];

const PAPER_COMBINATIONS = [
  "115/115/115 E",
  "115/115/115 B",
  "115/115/115 C",
  "140/115/115 B",
  "140/115/115 C",
  "140/115/115 E",
  "140/115/140 B",
  "140/115/140 C",
  "140/115/115 E",
  "140/125/140 B",
  "140/125/140 C",
  "140/125/140 E",
  "175/125/175 C",
  "115/115/115/115/115 BC",
  "140/115/115/115/140 BE",
  "140/115/115/115/140 BC",
  "140/125/125/125/140 BC",
  "175/125/125/125/175 BC",
  "3KL",
];

// Accepts "10", "10.5", "1/2", "10 1/2" — returns a number or null.
function parseFraction(val) {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'number') return isNaN(val) ? null : val;
  const s = String(val).trim();
  if (!s) return null;
  const mixed = s.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) return parseFloat(mixed[1]) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (frac) return parseInt(frac[1], 10) / parseInt(frac[2], 10);
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}

const STATUS_OPTIONS = ["Released", "In-Process", "FG", "No RM"];

function getDepartmentForPart(part) {
  if (!part) return "Box Making";
  if (part.includes("RSC")) return "Box Making";
  if (part.includes("Partition") || part.includes("Die-Cutted")) return "Box Assy";
  if (part.includes("Pallet")) return "Pallet Making";
  return "Box Making";
}

function statusBadgeClass(status) {
  switch (status) {
    case "Released":   return "badge badge-released";
    case "In-Process": return "badge badge-process";
    case "FG":         return "badge badge-fg";
    case "No RM":      return "badge badge-norm";
    default:           return "badge";
  }
}

function fmtDate(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d)) return '-';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtDateInput(iso) {
  // YYYY-MM-DD for <input type="date">
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function daysBetween(deadline, today = new Date()) {
  const d = new Date(deadline);
  if (isNaN(d)) return null;
  const diff = d.setHours(0,0,0,0) - new Date(today).setHours(0,0,0,0);
  return Math.round(diff / 86400000);
}

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replaceAll('"','&quot;').replaceAll("'",'&#39;');
}

function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 200);
  }, 2600);
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Build sidebar (called by each page)
async function renderSidebar(active) {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar) return;

  let username = '';
  let role = 'user';
  try {
    const me = await API.me();
    username = me && me.username ? me.username : '';
    role = (me && me.role) || 'user';
  } catch (e) {
    if (e && e.status === 401) {
      window.location.href = 'login.html';
      return;
    }
  }

  const usersLink = role === 'superadmin'
    ? `<a href="users.html" class="${active==='users'?'active':''}"><span>Users</span></a>`
    : '';
  const roleBadge = role === 'superadmin'
    ? `<span style="display:inline-block;background:#fef3c7;color:#92400e;border-radius:4px;padding:1px 6px;font-size:10px;font-weight:600;margin-left:4px;">SUPERADMIN</span>`
    : '';

  sidebar.innerHTML = `
    <div class="brand">
      <img src="assets/logo.jpg" alt="3D Container Logo" />
      <div>
        <div class="brand-text">3D Container</div>
        <div class="brand-sub">Packaging Phils., Corp.</div>
      </div>
    </div>
    <nav class="nav">
      <a href="index.html"           class="${active==='orders'?'active':''}"><span>Orders</span></a>
      <a href="customer-items.html"  class="${active==='items'?'active':''}"><span>Customer Items</span></a>
      <a href="process-status.html"  class="${active==='process'?'active':''}"><span>Process Status</span></a>
      <a href="delivery-plan.html"   class="${active==='delivery'?'active':''}"><span>Delivery Plan</span></a>
      ${usersLink}
    </nav>
    <div style="margin-top:auto;padding:12px 8px;border-top:1px solid var(--border);font-size:12px;">
      ${username ? `<div style="color:var(--muted);margin-bottom:8px;">Signed in as <strong>${escapeHtml(username)}</strong>${roleBadge}</div>` : ''}
      <button class="btn btn-sm" style="width:100%;margin-bottom:6px;" id="btn-change-pw">Change Password</button>
      <button class="btn btn-sm" style="width:100%;" id="btn-logout">Logout</button>
    </div>
  `;
  const btn = document.getElementById('btn-logout');
  if (btn) btn.addEventListener('click', async () => {
    try { await API.logout(); } catch (_) {}
    window.location.href = 'login.html';
  });
  const cpBtn = document.getElementById('btn-change-pw');
  if (cpBtn) cpBtn.addEventListener('click', openChangePasswordModal);
}

function openChangePasswordModal() {
  let modal = document.getElementById('change-pw-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'modal';
    modal.id = 'change-pw-modal';
    modal.innerHTML = `
      <div class="modal-content" style="max-width:400px;">
        <div class="modal-header">
          <h3>Change My Password</h3>
          <button class="modal-close" type="button" data-close-cp>&times;</button>
        </div>
        <form id="change-pw-form" class="modal-body">
          <div class="form-group">
            <label>Current Password</label>
            <input type="password" id="cp-current" required />
          </div>
          <div class="form-group">
            <label>New Password</label>
            <input type="password" id="cp-new" minlength="4" required />
          </div>
          <div class="form-group">
            <label>Confirm New Password</label>
            <input type="password" id="cp-confirm" minlength="4" required />
          </div>
          <div class="modal-footer">
            <button type="button" class="btn" data-close-cp>Cancel</button>
            <button type="submit" class="btn btn-primary">Update Password</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelectorAll('[data-close-cp]').forEach(el =>
      el.addEventListener('click', () => modal.classList.remove('open'))
    );

    modal.querySelector('#change-pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const cur = document.getElementById('cp-current').value;
      const nw  = document.getElementById('cp-new').value;
      const cf  = document.getElementById('cp-confirm').value;
      if (nw !== cf) { toast('New passwords do not match', 'error'); return; }
      try {
        await API.changePassword(cur, nw);
        toast('Password updated');
        modal.classList.remove('open');
        document.getElementById('change-pw-form').reset();
      } catch (ex) {
        toast(ex.message || 'Failed to change password', 'error');
      }
    });
  }
  document.getElementById('cp-current').value = '';
  document.getElementById('cp-new').value = '';
  document.getElementById('cp-confirm').value = '';
  modal.classList.add('open');
}
