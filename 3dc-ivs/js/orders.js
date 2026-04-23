renderSidebar('orders');

let allItems = [];   // customer items cache for the modal
let allCodes = [];

async function loadSummary() {
  try {
    const s = await API.dashboardSummary();
    const cards = [
      { label: 'Total Orders',  value: s.totalOrders,    cls: '' },
      { label: 'Released',      value: s.releasedCount,  cls: 'released' },
      { label: 'In-Process',    value: s.inProcessCount, cls: 'process' },
      { label: 'Finished (FG)', value: s.fgCount,        cls: 'fg' },
      { label: 'No RM',         value: s.noRmCount,      cls: 'norm' },
    ];
    document.getElementById('summary-cards').innerHTML = cards.map(c => `
      <div class="card ${c.cls}">
        <div class="label">${c.label}</div>
        <div class="value">${c.value}</div>
      </div>`).join('');
  } catch (e) { toast(e.message, 'error'); }
}

async function loadOrders() {
  const tbody = document.getElementById('orders-tbody');
  tbody.innerHTML = `<tr><td colspan="11" class="loading">Loading...</td></tr>`;
  try {
    const orders = await API.listOrders();
    if (!orders.length) {
      tbody.innerHTML = `<tr><td colspan="11" class="empty">No orders yet. Click "Add Order" to create one.</td></tr>`;
      return;
    }
    tbody.innerHTML = orders.map(o => `
      <tr>
        <td><strong>${escapeHtml(o.customerCode)}</strong></td>
        <td class="truncate" title="${escapeHtml(o.itemName)}">${escapeHtml(o.itemName)}</td>
        <td>${escapeHtml(o.category)}</td>
        <td class="text-right font-mono">${o.orderQty.toLocaleString()}</td>
        <td>${escapeHtml(o.department)}</td>
        <td class="font-mono">${o.paperLength && o.paperWidth ? `${o.paperLength} x ${o.paperWidth}` : '-'}</td>
        <td>${escapeHtml(o.paperCombination || '-')}</td>
        <td><span class="${statusBadgeClass(o.status)}">${escapeHtml(o.status)}</span></td>
        <td>${fmtDate(o.deadline)}</td>
        <td class="truncate" title="${escapeHtml(o.remarks)}">${escapeHtml(o.remarks || '-')}</td>
        <td class="text-right">
          <button class="btn btn-sm" onclick="editOrder(${o.id})">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="deleteOrder(${o.id})">×</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="11" class="empty">Failed to load: ${escapeHtml(e.message)}</td></tr>`;
  }
}

async function deleteOrder(id) {
  if (!confirm('Delete this order? This will also remove its process tracking.')) return;
  try {
    await API.deleteOrder(id);
    toast('Order deleted');
    loadOrders(); loadSummary();
  } catch (e) { toast(e.message, 'error'); }
}

async function editOrder(id) {
  try {
    const o = await fetch(`api/orders.php?id=${id}`).then(r => r.json());
    document.getElementById('order-modal-title').textContent = 'Edit Order';
    document.getElementById('order-id').value = id;

    // For edit mode we lock the customer/item selectors (only allow qty/status/deadline/remarks edits).
    const ccSel = document.getElementById('f-customerCode');
    ccSel.innerHTML = `<option value="${escapeHtml(o.customerCode)}">${escapeHtml(o.customerCode)}</option>`;
    ccSel.disabled = true;
    const itemSel = document.getElementById('f-customerItemId');
    itemSel.innerHTML = `<option value="">${escapeHtml(o.itemName)}</option>`;
    itemSel.disabled = true;
    document.getElementById('f-category').value = o.category;
    document.getElementById('f-orderQty').value = o.orderQty;
    document.getElementById('f-status').value = o.status;
    document.getElementById('f-deadline').value = fmtDateInput(o.deadline);
    document.getElementById('f-remarks').value = o.remarks || '';
    openModal('order-modal');
  } catch (e) { toast(e.message, 'error'); }
}

async function openAddOrder() {
  document.getElementById('order-modal-title').textContent = 'Add Order';
  document.getElementById('order-id').value = '';
  document.getElementById('order-form').reset();
  document.getElementById('f-category').value = '';

  // Load customer codes
  try {
    allCodes = await API.listCustomerCodes();
    const ccSel = document.getElementById('f-customerCode');
    ccSel.disabled = false;
    ccSel.innerHTML = `<option value="">— Select customer —</option>` +
      allCodes.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    const itemSel = document.getElementById('f-customerItemId');
    itemSel.disabled = false;
    itemSel.innerHTML = `<option value="">— Select customer first —</option>`;
  } catch (e) { toast(e.message, 'error'); }

  openModal('order-modal');
}

document.getElementById('btn-add-order').addEventListener('click', openAddOrder);

document.getElementById('f-customerCode').addEventListener('change', async (e) => {
  const code = e.target.value;
  const itemSel = document.getElementById('f-customerItemId');
  if (!code) {
    itemSel.innerHTML = `<option value="">— Select customer first —</option>`;
    document.getElementById('f-category').value = '';
    return;
  }
  try {
    allItems = await API.listCustomerItems(code);
    if (!allItems.length) {
      itemSel.innerHTML = `<option value="">No items for this customer</option>`;
      return;
    }
    itemSel.innerHTML = `<option value="">— Select item —</option>` +
      allItems.map(i => `<option value="${i.id}">${escapeHtml(i.itemName)} (${escapeHtml(i.parts)})</option>`).join('');
  } catch (err) { toast(err.message, 'error'); }
});

document.getElementById('f-customerItemId').addEventListener('change', (e) => {
  const item = allItems.find(i => i.id == e.target.value);
  document.getElementById('f-category').value = item ? item.parts : '';
});

document.getElementById('btn-save-order').addEventListener('click', async () => {
  const id = document.getElementById('order-id').value;
  try {
    if (id) {
      await API.updateOrder(id, {
        orderQty: parseInt(document.getElementById('f-orderQty').value, 10),
        status: document.getElementById('f-status').value,
        deadline: document.getElementById('f-deadline').value,
        remarks: document.getElementById('f-remarks').value,
      });
      toast('Order updated');
    } else {
      const itemId = document.getElementById('f-customerItemId').value;
      const cc = document.getElementById('f-customerCode').value;
      if (!cc || !itemId) return toast('Customer and item are required', 'error');
      await API.createOrder({
        customerItemId: parseInt(itemId, 10),
        customerCode: cc,
        orderQty: parseInt(document.getElementById('f-orderQty').value, 10),
        deadline: document.getElementById('f-deadline').value,
        remarks: document.getElementById('f-remarks').value,
      });
      toast('Order created');
    }
    closeModal('order-modal');
    loadOrders(); loadSummary();
  } catch (e) { toast(e.message, 'error'); }
});

loadSummary();
loadOrders();
