const STORAGE_MENU = 'southSpice_menu';
const STORAGE_SALES = 'southSpice_sales';
const MENU_VERSION = 2;
const UPI_ID = 'southspice@upi';

const DEFAULT_MENU = [
  { id: '1', name: 'Idly', price: 30, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9b/Idli_Sambar.jpg/640px-Idli_Sambar.jpg' },
  { id: '2', name: 'Puttu', price: 40, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b8/Puttu_and_Kadala_curry.jpg/640px-Puttu_and_Kadala_curry.jpg' },
  { id: '3', name: 'Poori', price: 35, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Poori_Bhaji.jpg/640px-Poori_Bhaji.jpg' },
  { id: '4', name: 'Coffee', price: 20, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/45/A_small_cup_of_coffee.JPG/640px-A_small_cup_of_coffee.JPG' },
  { id: '5', name: 'Dosai', price: 50, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8f/Masala_Dosa_at_MTR_restaurant_in_Bangalore.jpg/640px-Masala_Dosa_at_MTR_restaurant_in_Bangalore.jpg' },
  { id: '6', name: 'Vada', price: 25, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5a/Medu_vada.JPG/640px-Medu_vada.JPG' },
  { id: '7', name: 'Bujji', price: 30, image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Mirchi_Bajji.jpg/640px-Mirchi_Bajji.jpg' }
];

let menu = [];
let cart = [];
let editingId = null;
let qrInstance = null;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function init() {
  loadMenu();
  bindTabs();
  bindCartActions();
  bindMenuForm();
  bindReport();
  renderMenu();
  renderCart();
  renderManageTable();
  renderReport();
}

function loadMenu() {
  const version = localStorage.getItem('southSpice_menuVersion');
  const stored = localStorage.getItem(STORAGE_MENU);

  if (version !== String(MENU_VERSION)) {
    menu = [...DEFAULT_MENU];
    saveMenu();
    localStorage.setItem('southSpice_menuVersion', MENU_VERSION);
    return;
  }

  menu = stored ? JSON.parse(stored) : [...DEFAULT_MENU];
  if (!stored) saveMenu();
}

function saveMenu() {
  localStorage.setItem(STORAGE_MENU, JSON.stringify(menu));
}

function getSales() {
  const stored = localStorage.getItem(STORAGE_SALES);
  return stored ? JSON.parse(stored) : [];
}

function saveSale(sale) {
  const sales = getSales();
  sales.push(sale);
  localStorage.setItem(STORAGE_SALES, JSON.stringify(sales));
}

function formatCurrency(amount) {
  return '₹' + Math.round(amount);
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { toast.hidden = true; }, 2500);
}

function bindTabs() {
  $$('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('.tab-btn').forEach((b) => b.classList.remove('active'));
      $$('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`#tab-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'report') renderReport();
      if (btn.dataset.tab === 'manage') renderManageTable();
    });
  });
}

function renderMenu() {
  const grid = $('#menu-grid');
  if (menu.length === 0) {
    grid.innerHTML = '<p class="empty-cart">No menu items. Add items in Manage Menu.</p>';
    return;
  }
  grid.innerHTML = menu.map((item) => `
    <div class="menu-item" data-id="${item.id}">
      <img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/400x300?text=${encodeURIComponent(item.name)}'">
      <div class="menu-item-info">
        <h3>${item.name}</h3>
        <span class="price">${formatCurrency(item.price)}</span>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.menu-item').forEach((el) => {
    el.addEventListener('click', () => addToCart(el.dataset.id));
  });
}

function addToCart(id) {
  const item = menu.find((m) => m.id === id);
  if (!item) return;

  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id: item.id, name: item.name, price: item.price, qty: 1 });
  }

  renderCart();
  showToast(`${item.name} added to bill`);
}

function updateQty(id, delta) {
  const line = cart.find((c) => c.id === id);
  if (!line) return;

  line.qty += delta;
  if (line.qty <= 0) {
    cart = cart.filter((c) => c.id !== id);
  }
  renderCart();
}

function getCartTotals() {
  const total = cart.reduce((sum, c) => sum + c.price * c.qty, 0);
  return { total };
}

function renderCart() {
  const container = $('#cart-items');
  const count = cart.reduce((sum, c) => sum + c.qty, 0);

  $('#cart-count').textContent = `${count} item${count !== 1 ? 's' : ''}`;

  if (cart.length === 0) {
    container.innerHTML = '<p class="empty-cart">No items yet. Tap a menu item to start.</p>';
  } else {
    container.innerHTML = cart.map((c) => `
      <div class="cart-line">
        <div class="cart-line-info">
          <div class="name">${c.name}</div>
          <div class="unit-price">${formatCurrency(c.price)} each</div>
        </div>
        <div class="cart-line-controls">
          <button class="qty-btn" data-action="minus" data-id="${c.id}">−</button>
          <span class="qty-value">${c.qty}</span>
          <button class="qty-btn" data-action="plus" data-id="${c.id}">+</button>
        </div>
        <span class="line-total">${formatCurrency(c.price * c.qty)}</span>
      </div>
    `).join('');

    container.querySelectorAll('.qty-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const delta = btn.dataset.action === 'plus' ? 1 : -1;
        updateQty(btn.dataset.id, delta);
      });
    });
  }

  const { total } = getCartTotals();
  $('#total').textContent = formatCurrency(total);
}

function bindCartActions() {
  $('#btn-clear').addEventListener('click', () => {
    if (cart.length === 0) {
      showToast('Cart is already empty');
      return;
    }
    if (confirm('Clear all items from the cart?')) {
      cart = [];
      renderCart();
      showToast('Cart cleared');
    }
  });

  $('#btn-print').addEventListener('click', printBill);
  $('#btn-pay').addEventListener('click', openPayModal);
  $('#modal-close').addEventListener('click', closePayModal);
  $('.modal-backdrop').addEventListener('click', closePayModal);
  $('#btn-confirm-pay').addEventListener('click', confirmPayment);
}

function printBill() {
  if (cart.length === 0) {
    showToast('Add items before printing');
    return;
  }

  const { total } = getCartTotals();
  const now = new Date();

  const rows = cart.map((c) => `
    <tr>
      <td>${escapeHtml(c.name)}</td>
      <td>${c.qty}</td>
      <td>${formatCurrency(c.price)}</td>
      <td>${formatCurrency(c.price * c.qty)}</td>
    </tr>
  `).join('');

  const billStyles = `
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Courier New', Courier, monospace;
      padding: 24px;
      max-width: 320px;
      margin: 0 auto;
      color: #000;
    }
    .header { text-align: center; border-bottom: 2px dashed #000; padding-bottom: 12px; margin-bottom: 16px; }
    .header h1 { font-size: 22px; margin-bottom: 4px; }
    .header p { font-size: 13px; }
    .date { font-size: 12px; margin-top: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { padding: 6px 4px; text-align: left; border-bottom: 1px dotted #999; font-size: 13px; }
    th { border-bottom: 1px solid #000; }
    .total { text-align: right; font-weight: bold; font-size: 16px; margin-top: 8px; }
    .footer { text-align: center; margin-top: 24px; font-style: italic; font-size: 13px; }
    @media print { body { padding: 0; } }
  `;

  const billBody = `
  <div class="header">
    <h1>South Spice</h1>
    <p>Traditional South Indian Kitchen</p>
    <p class="date">${now.toLocaleString('en-IN')}</p>
  </div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th>Qty</th>
        <th>Price</th>
        <th>Amt</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <p class="total">Total: ${formatCurrency(total)}</p>
  <p class="footer">Thank you! Visit again.</p>`;

  const billHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Bill - South Spice</title>
  <style>${billStyles}</style>
</head>
<body>${billBody}</body>
</html>`;

  function triggerPrint(doc, win) {
    doc.open();
    doc.write(billHtml);
    doc.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 300);
  }

  const printWindow = window.open('', '_blank', 'width=400,height=600');

  if (printWindow) {
    triggerPrint(printWindow.document, printWindow);
    printWindow.onafterprint = () => printWindow.close();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.setAttribute('title', 'Print bill');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);

  const iframeWin = iframe.contentWindow;
  triggerPrint(iframe.contentDocument, iframeWin);
  iframeWin.onafterprint = () => iframe.remove();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function openPayModal() {
  if (cart.length === 0) {
    showToast('Add items before paying');
    return;
  }

  const { total } = getCartTotals();
  $('#modal-total').textContent = formatCurrency(total);

  const qrContainer = $('#qr-code');
  qrContainer.innerHTML = '';

  const upiString = `upi://pay?pa=${UPI_ID}&pn=South%20Spice&am=${total.toFixed(2)}&cu=INR`;
  qrInstance = new QRCode(qrContainer, {
    text: upiString,
    width: 200,
    height: 200,
    colorDark: '#1a1510',
    colorLight: '#ffffff'
  });

  $('#pay-modal').hidden = false;
}

function closePayModal() {
  $('#pay-modal').hidden = true;
  $('#qr-code').innerHTML = '';
  qrInstance = null;
}

function confirmPayment() {
  if (cart.length === 0) return;

  const { total } = getCartTotals();
  const sale = {
    id: Date.now().toString(),
    date: new Date().toISOString(),
    items: cart.map((c) => ({ name: c.name, qty: c.qty, price: c.price })),
    total,
    payment: 'UPI'
  };

  saveSale(sale);
  cart = [];
  renderCart();
  closePayModal();
  showToast('Payment recorded! Bill saved.');
}

function bindMenuForm() {
  const form = $('#menu-form');

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = $('#item-name').value.trim();
    const price = parseFloat($('#item-price').value);
    const image = $('#item-image').value.trim();

    if (!name || !price || !image) return;

    if (editingId) {
      const item = menu.find((m) => m.id === editingId);
      if (item) {
        item.name = name;
        item.price = price;
        item.image = image;
      }
      showToast(`${name} updated`);
      cancelEdit();
    } else {
      const newItem = {
        id: Date.now().toString(),
        name,
        price,
        image
      };
      menu.push(newItem);
      showToast(`${name} added to menu`);
      form.reset();
    }

    saveMenu();
    renderMenu();
    renderManageTable();
  });

  $('#form-cancel').addEventListener('click', cancelEdit);
}

function cancelEdit() {
  editingId = null;
  $('#edit-id').value = '';
  $('#menu-form').reset();
  $('#form-submit').textContent = 'Add Item';
  $('#form-cancel').hidden = true;
}

function editItem(id) {
  const item = menu.find((m) => m.id === id);
  if (!item) return;

  editingId = id;
  $('#item-name').value = item.name;
  $('#item-price').value = item.price;
  $('#item-image').value = item.image;
  $('#form-submit').textContent = 'Update Item';
  $('#form-cancel').hidden = false;

  $$('.tab-btn').forEach((b) => b.classList.remove('active'));
  $$('.tab-panel').forEach((p) => p.classList.remove('active'));
  $$('.tab-btn[data-tab="manage"]').forEach((b) => b.classList.add('active'));
  $('#tab-manage').classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteItem(id) {
  const item = menu.find((m) => m.id === id);
  if (!item) return;

  if (!confirm(`Delete "${item.name}" from the menu?`)) return;

  menu = menu.filter((m) => m.id !== id);
  cart = cart.filter((c) => c.id !== id);

  if (editingId === id) cancelEdit();

  saveMenu();
  renderMenu();
  renderManageTable();
  renderCart();
  showToast(`${item.name} removed`);
}

function renderManageTable() {
  const tbody = $('#manage-table-body');

  if (menu.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#6b5f52;">No menu items yet.</td></tr>';
    return;
  }

  tbody.innerHTML = menu.map((item) => `
    <tr>
      <td><img src="${item.image}" alt="${item.name}" onerror="this.src='https://via.placeholder.com/48?text=?'"></td>
      <td>${item.name}</td>
      <td>${formatCurrency(item.price)}</td>
      <td>
        <button class="btn btn-edit" data-edit="${item.id}">Edit</button>
        <button class="btn btn-danger" data-delete="${item.id}">Delete</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => editItem(btn.dataset.edit));
  });

  tbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => deleteItem(btn.dataset.delete));
  });
}

function bindReport() {
  const monthInput = $('#report-month');
  const now = new Date();
  monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  monthInput.addEventListener('change', renderReport);
}

function renderReport() {
  const monthVal = $('#report-month').value;
  if (!monthVal) return;

  const [year, month] = monthVal.split('-').map(Number);
  const sales = getSales().filter((s) => {
    const d = new Date(s.date);
    return d.getFullYear() === year && d.getMonth() + 1 === month;
  });

  const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);
  const totalOrders = sales.length;
  const itemsSold = sales.reduce((sum, s) => sum + s.items.reduce((iSum, i) => iSum + i.qty, 0), 0);
  const avgOrder = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  $('#stat-revenue').textContent = formatCurrency(totalRevenue);
  $('#stat-orders').textContent = totalOrders;
  $('#stat-items').textContent = itemsSold;
  $('#stat-avg').textContent = formatCurrency(avgOrder);

  const tbody = $('#report-table-body');
  const emptyMsg = $('#report-empty');

  if (sales.length === 0) {
    tbody.innerHTML = '';
    emptyMsg.classList.add('visible');
    return;
  }

  emptyMsg.classList.remove('visible');

  const sorted = [...sales].sort((a, b) => new Date(b.date) - new Date(a.date));

  tbody.innerHTML = sorted.map((s) => {
    const itemsList = s.items.map((i) => `${i.name} ×${i.qty}`).join(', ');
    const dateStr = new Date(s.date).toLocaleString('en-IN');
    return `
      <tr>
        <td>${dateStr}</td>
        <td>${itemsList}</td>
        <td>${formatCurrency(s.total)}</td>
        <td>${s.payment}</td>
      </tr>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', init);
