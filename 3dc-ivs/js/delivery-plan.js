renderSidebar('delivery');

async function load() {
  const tbody = document.getElementById('plan-tbody');
  tbody.innerHTML = `<tr><td colspan="10" class="loading">Loading...</td></tr>`;
  try {
    const items = await API.listDeliveryPlan();
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="empty">No orders to deliver.</td></tr>`;
      return;
    }
    const today = new Date();
    tbody.innerHTML = items.map(o => {
      const days = daysBetween(o.deadline, today);
      const overdue = days !== null && days < 0 && o.status !== 'FG';
      const urgent  = days !== null && days >= 0 && days <= 3 && o.status !== 'FG';
      const cls = overdue ? 'row-overdue' : urgent ? 'row-urgent' : '';
      let dayBadge = '-';
      if (days !== null) {
        if (o.status === 'FG') dayBadge = `<span class="badge badge-fg">Done</span>`;
        else if (overdue) dayBadge = `<span class="badge badge-overdue">${Math.abs(days)}d overdue</span>`;
        else if (urgent) dayBadge = `<span class="badge badge-urgent">${days}d</span>`;
        else dayBadge = `<span class="badge">${days}d</span>`;
      }
      return `
        <tr class="${cls}">
          <td><strong>${fmtDate(o.deadline)}</strong></td>
          <td>${dayBadge}</td>
          <td><strong>${escapeHtml(o.customerCode)}</strong></td>
          <td class="truncate" title="${escapeHtml(o.itemName)}">${escapeHtml(o.itemName)}</td>
          <td>${escapeHtml(o.category)}</td>
          <td class="text-right font-mono">${o.orderQty.toLocaleString()}</td>
          <td>${escapeHtml(o.department)}</td>
          <td><span class="${statusBadgeClass(o.status)}">${escapeHtml(o.status)}</span></td>
          <td class="text-muted">${escapeHtml(o.processProgress || '-')}</td>
          <td class="truncate" title="${escapeHtml(o.remarks)}">${escapeHtml(o.remarks || '-')}</td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty">Failed: ${escapeHtml(e.message)}</td></tr>`;
  }
}

load();
