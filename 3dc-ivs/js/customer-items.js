renderSidebar('items');

// Populate static dropdowns
const partsSel = document.getElementById('f-parts');
partsSel.innerHTML = `<option value="">— Select —</option>` +
  PARTS_LIST.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');

const combSel = document.getElementById('f-paperCombination');
combSel.innerHTML = `<option value="">— None —</option>` +
  PAPER_COMBINATIONS.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');

partsSel.addEventListener('change', () => {
  document.getElementById('f-department').value = getDepartmentForPart(partsSel.value);
});

async function loadItems() {
  const tbody = document.getElementById('items-tbody');
  tbody.innerHTML = `<tr><td colspan="9" class="loading">Loading...</td></tr>`;
  try {
    const items = await API.listCustomerItems();
    if (!items.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="empty">No customer items yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = items.map(i => `
      <tr>
        <td><strong>${escapeHtml(i.customerCode)}</strong></td>
        <td>${escapeHtml(i.itemName)}</td>
        <td>${escapeHtml(i.printColor)}</td>
        <td><span class="badge">${escapeHtml(i.parts)}</span></td>
        <td class="text-right font-mono">${i.qtyPerSet}</td>
        <td>${escapeHtml(i.department)}</td>
        <td class="font-mono">${i.paperLength && i.paperWidth ? `${i.paperLength} x ${i.paperWidth}` : '-'}</td>
        <td>${escapeHtml(i.paperCombination || '-')}</td>
        <td class="text-right">
          <button class="btn btn-sm" onclick='editItem(${JSON.stringify(i)})'>Edit</button>
          <button class="btn btn-sm btn-danger" onclick="deleteItem(${i.id})">×</button>
        </td>
      </tr>
    `).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="9" class="empty">Failed to load: ${escapeHtml(e.message)}</td></tr>`;
  }
}

async function deleteItem(id) {
  if (!confirm('Delete this customer item?')) return;
  try { await API.deleteCustomerItem(id); toast('Item deleted'); loadItems(); }
  catch (e) { toast(e.message, 'error'); }
}

function editItem(i) {
  document.getElementById('item-modal-title').textContent = 'Edit Customer Item';
  document.getElementById('item-id').value = i.id;
  document.getElementById('f-customerCode').value = i.customerCode;
  document.getElementById('f-itemName').value = i.itemName;
  document.getElementById('f-printColor').value = i.printColor;
  partsSel.value = i.parts;
  document.getElementById('f-qtyPerSet').value = i.qtyPerSet;
  document.getElementById('f-department').value = i.department;
  document.getElementById('f-paperLength').value = i.paperLength ?? '';
  document.getElementById('f-paperWidth').value = i.paperWidth ?? '';
  combSel.value = i.paperCombination || '';
  openModal('item-modal');
}

document.getElementById('btn-add-item').addEventListener('click', () => {
  document.getElementById('item-modal-title').textContent = 'Add Customer Item';
  document.getElementById('item-id').value = '';
  document.getElementById('item-form').reset();
  document.getElementById('f-department').value = '';
  openModal('item-modal');
});

document.getElementById('btn-save-item').addEventListener('click', async () => {
  const id = document.getElementById('item-id').value;
  const parts = partsSel.value;
  const body = {
    customerCode: document.getElementById('f-customerCode').value.trim(),
    itemName: document.getElementById('f-itemName').value.trim(),
    printColor: document.getElementById('f-printColor').value.trim(),
    parts,
    qtyPerSet: parseInt(document.getElementById('f-qtyPerSet').value, 10) || 0,
    department: getDepartmentForPart(parts),
    paperLength: parseFraction(document.getElementById('f-paperLength').value),
    paperWidth: parseFraction(document.getElementById('f-paperWidth').value),
    paperCombination: combSel.value || null,
  };
  if (!body.customerCode || !body.itemName || !body.printColor || !parts || !body.qtyPerSet) {
    return toast('Please fill in all required fields', 'error');
  }
  try {
    if (id) { await API.updateCustomerItem(id, body); toast('Item updated'); }
    else    { await API.createCustomerItem(body);     toast('Item created'); }
    closeModal('item-modal');
    loadItems();
  } catch (e) { toast(e.message, 'error'); }
});

loadItems();
