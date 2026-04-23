(async function () {
  await renderSidebar('users');

  const tbody = document.querySelector('#users-table tbody');
  const modal = 'user-modal';
  let me = null;

  try { me = await API.me(); } catch (_) { return; }
  if (me.role !== 'superadmin') {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--danger);padding:24px;">Only superadmins can view this page.</td></tr>`;
    document.getElementById('btn-add-user').disabled = true;
    return;
  }

  document.querySelectorAll('[data-close]').forEach(el =>
    el.addEventListener('click', () => closeModal(el.dataset.close))
  );

  document.getElementById('btn-add-user').addEventListener('click', () => {
    document.getElementById('user-modal-title').textContent = 'Add User';
    document.getElementById('user-id').value = '';
    document.getElementById('user-username').value = '';
    document.getElementById('user-username').disabled = false;
    document.getElementById('user-password').value = '';
    document.getElementById('user-password').required = true;
    document.getElementById('user-role').value = 'user';
    document.getElementById('pw-hint').textContent = '';
    openModal(modal);
  });

  document.getElementById('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('user-id').value;
    const username = document.getElementById('user-username').value.trim();
    const password = document.getElementById('user-password').value;
    const role     = document.getElementById('user-role').value;
    try {
      if (id) {
        const body = { role };
        if (password) body.password = password;
        await API.updateUser(id, body);
        toast('User updated');
      } else {
        await API.createUser({ username, password, role });
        toast('User created');
      }
      closeModal(modal);
      load();
    } catch (ex) {
      toast(ex.message || 'Failed to save user', 'error');
    }
  });

  async function load() {
    try {
      const users = await API.listUsers();
      if (!users.length) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);">No users.</td></tr>`;
        return;
      }
      tbody.innerHTML = users.map(u => {
        const isSelf = u.id === me.id;
        const roleBadge = u.role === 'superadmin'
          ? `<span class="badge" style="background:#fef3c7;color:#92400e;">Superadmin</span>`
          : `<span class="badge" style="background:#e5e7eb;color:#374151;">User</span>`;
        const pwCell = u.password_plain
          ? `<span class="pw" data-pw="${escapeHtml(u.password_plain)}" style="font-family:monospace;letter-spacing:2px;">••••••••</span>
             <button class="btn btn-sm pw-toggle" type="button" style="margin-left:6px;">Show</button>`
          : `<span style="color:var(--muted);font-size:12px;">(unknown — set before this version)</span>`;
        return `
          <tr>
            <td><strong>${escapeHtml(u.username)}</strong>${isSelf ? ' <span style="color:var(--muted);font-size:11px;">(you)</span>' : ''}</td>
            <td>${pwCell}</td>
            <td>${roleBadge}</td>
            <td>${fmtDate(u.created_at)}</td>
            <td>
              <button class="btn btn-sm" data-edit="${u.id}" data-username="${escapeHtml(u.username)}" data-role="${u.role}">Edit</button>
              ${isSelf ? '' : `<button class="btn btn-sm" style="color:var(--danger);" data-del="${u.id}" data-username="${escapeHtml(u.username)}">Delete</button>`}
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('.pw-toggle').forEach(btn => btn.addEventListener('click', () => {
        const span = btn.parentElement.querySelector('.pw');
        const showing = btn.textContent === 'Hide';
        if (showing) {
          span.textContent = '••••••••';
          btn.textContent = 'Show';
        } else {
          span.textContent = span.dataset.pw;
          btn.textContent = 'Hide';
        }
      }));

      tbody.querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
        document.getElementById('user-modal-title').textContent = 'Edit User';
        document.getElementById('user-id').value = b.dataset.edit;
        document.getElementById('user-username').value = b.dataset.username;
        document.getElementById('user-username').disabled = true;
        document.getElementById('user-password').value = '';
        document.getElementById('user-password').required = false;
        document.getElementById('user-role').value = b.dataset.role;
        document.getElementById('pw-hint').textContent = '(leave blank to keep current)';
        openModal(modal);
      }));

      tbody.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
        if (!confirm(`Delete user "${b.dataset.username}"? This cannot be undone.`)) return;
        try {
          await API.deleteUser(b.dataset.del);
          toast('User deleted');
          load();
        } catch (ex) {
          toast(ex.message || 'Failed to delete user', 'error');
        }
      }));
    } catch (ex) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--danger);">Failed to load: ${escapeHtml(ex.message)}</td></tr>`;
    }
  }

  load();
})();
