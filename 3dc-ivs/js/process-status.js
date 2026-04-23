renderSidebar('process');

let activeTab = 'Summary';
let cachedDeadlines = new Map(); // orderId -> deadline (ISO)

document.querySelectorAll('#ps-tabs .tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#ps-tabs .tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeTab = btn.dataset.tab;
    render();
  });
});

async function render() {
  const root = document.getElementById('ps-content');
  root.innerHTML = `<div class="loading">Loading...</div>`;
  if (activeTab === 'Summary') {
    return renderSummary(root);
  }
  return renderDepartment(root, activeTab);
}

async function renderDepartment(root, dept) {
  try {
    const items = await API.listProcessStatus(dept);
    if (!items.length) {
      root.innerHTML = `<div class="table-wrap"><div class="empty">No active processes for ${escapeHtml(dept)}.</div></div>`;
      return;
    }
    const first = items[0];
    const hasP4 = !!first.process4Name;
    root.innerHTML = `
      <div class="table-wrap">
        <table class="process-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Item</th>
              <th>Part</th>
              <th class="text-right">Target QTY</th>
              <th class="text-center">Release</th>
              <th class="text-center">${escapeHtml(first.process1Name)}</th>
              <th class="text-center">${escapeHtml(first.process2Name)}</th>
              <th class="text-center">${escapeHtml(first.process3Name)}</th>
              ${hasP4 ? `<th class="text-center">${escapeHtml(first.process4Name)}</th>` : ''}
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${items.map(it => row(it, hasP4)).join('')}
          </tbody>
        </table>
      </div>
    `;
    bindInputs();
  } catch (e) { root.innerHTML = `<div class="empty">Failed: ${escapeHtml(e.message)}</div>`; }
}

function row(it, hasP4) {
  const cls = it.isFinished ? 'row-finished' : '';
  return `
    <tr class="${cls}" data-id="${it.id}">
      <td><strong>${escapeHtml(it.customerCode)}</strong></td>
      <td class="truncate" title="${escapeHtml(it.itemName)}">${escapeHtml(it.itemName)}</td>
      <td><span class="badge">${escapeHtml(it.partName)}</span></td>
      <td class="text-right font-mono"><strong>${it.qtyNeeded.toLocaleString()}</strong></td>
      ${cell(it, 'release', it.release)}
      ${cell(it, 'process1', it.process1)}
      ${cell(it, 'process2', it.process2)}
      ${cell(it, 'process3', it.process3)}
      ${hasP4 ? cell(it, 'process4', it.process4 ?? 0) : ''}
      <td><input class="remarks-input" data-id="${it.id}" data-field="remarks" value="${escapeHtml(it.remarks || '')}" placeholder="Remarks..." /></td>
    </tr>
  `;
}

function cell(it, field, val) {
  const complete = val >= it.qtyNeeded ? 'complete' : '';
  return `<td class="text-center"><input type="number" min="0" class="process-input ${complete}" data-id="${it.id}" data-field="${field}" data-max="${it.qtyNeeded}" value="${val}" /></td>`;
}

function bindInputs() {
  document.querySelectorAll('.process-input, .remarks-input').forEach(input => {
    const isNum = input.classList.contains('process-input');
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
    input.addEventListener('blur', async () => {
      const id = input.dataset.id;
      const field = input.dataset.field;
      const value = isNum ? (parseInt(input.value, 10) || 0) : input.value;
      try {
        await API.updateProcessStatus(id, { [field]: value });
        if (isNum) {
          const max = parseInt(input.dataset.max, 10);
          input.classList.toggle('complete', value >= max);
        }
        toast('Saved', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
  });
}

async function renderSummary(root) {
  try {
    const [items, plan] = await Promise.all([
      API.listProcessStatus(),
      API.listDeliveryPlan(),
    ]);
    cachedDeadlines = new Map();
    plan.forEach(p => cachedDeadlines.set(p.id, p.deadline));

    const today = new Date();
    const unfinished = items
      .filter(i => !i.isFinished)
      .map(i => ({ ...i, deadline: cachedDeadlines.get(i.orderId) || null }))
      .sort((a, b) => {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });

    if (!unfinished.length) {
      root.innerHTML = `<div class="table-wrap"><div class="empty">No unfinished items.</div></div>`;
      return;
    }

    root.innerHTML = `
      <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
        <button class="btn btn-sm" id="btn-export-csv">Export CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Deadline</th><th>Days Left</th><th>Customer</th><th>Item</th>
              <th>Part</th><th>Department</th>
              <th class="text-right">Target QTY</th>
              <th class="text-right">Last Step</th>
              <th>Progress</th><th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${unfinished.map(it => summaryRow(it, today)).join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('btn-export-csv').addEventListener('click', () => exportCsv(unfinished, today));
  } catch (e) {
    root.innerHTML = `<div class="empty">Failed: ${escapeHtml(e.message)}</div>`;
  }
}

function summaryRow(it, today) {
  const days = it.deadline ? daysBetween(it.deadline, today) : null;
  const isOverdue = days !== null && days < 0;
  const isUrgent = days !== null && days >= 0 && days <= 3;
  const cls = isOverdue ? 'row-overdue' : (isUrgent ? 'row-urgent' : '');

  const lastVal = it.process4Name ? (it.process4 ?? 0) : it.process3;
  const lastName = it.process4Name || it.process3Name;
  const pct = Math.min(100, Math.round((lastVal / it.qtyNeeded) * 100));

  let daysCell = '-';
  if (days !== null) {
    if (isOverdue) daysCell = `<span class="badge badge-overdue">${Math.abs(days)}d overdue</span>`;
    else if (isUrgent) daysCell = `<span class="badge badge-urgent">${days}d</span>`;
    else daysCell = `<span class="badge">${days}d</span>`;
  }

  return `
    <tr class="${cls}">
      <td><strong>${fmtDate(it.deadline)}</strong></td>
      <td>${daysCell}</td>
      <td><strong>${escapeHtml(it.customerCode)}</strong></td>
      <td class="truncate" title="${escapeHtml(it.itemName)}">${escapeHtml(it.itemName)}</td>
      <td><span class="badge">${escapeHtml(it.partName)}</span></td>
      <td class="text-muted">${escapeHtml(it.department)}</td>
      <td class="text-right font-mono"><strong>${it.qtyNeeded.toLocaleString()}</strong></td>
      <td class="text-right font-mono"><span class="text-muted" style="font-size:11px">${escapeHtml(lastName)}:</span> ${lastVal.toLocaleString()}</td>
      <td>
        <div class="progress">
          <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
          <span class="progress-pct">${pct}%</span>
        </div>
      </td>
      <td class="truncate" title="${escapeHtml(it.remarks || '')}">${escapeHtml(it.remarks || '-')}</td>
    </tr>
  `;
}

function exportCsv(items, today) {
  const headers = ['Deadline','Days Left','Customer','Item','Part','Department','Target QTY','Last Step Name','Last Step QTY','Progress %','Remarks'];
  const rows = items.map(it => {
    const days = it.deadline ? daysBetween(it.deadline, today) : '';
    const lastVal = it.process4Name ? (it.process4 ?? 0) : it.process3;
    const lastName = it.process4Name || it.process3Name;
    const pct = Math.round((lastVal / it.qtyNeeded) * 100);
    return [
      fmtDate(it.deadline), days, it.customerCode, it.itemName, it.partName,
      it.department, it.qtyNeeded, lastName, lastVal, pct, (it.remarks || '').replaceAll('\n',' '),
    ].map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `process-summary-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

render();
