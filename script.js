// Currency formatter (INR with comma separators)
const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

// Category presets
const CATEGORY_PRESETS = {
  income: ['Salary', 'Investment', 'Other'],
  expense: ['Food', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Health', 'Other']
};

function populateCategories() {
  const type = typeInput.value || '';
  const options = CATEGORY_PRESETS[type] || [];
  categoryInput.innerHTML = '<option value="">Select Category</option>' + options.map(o => `<option value="${o}">${o}</option>`).join('');
  handleCategoryChange();
}

// ============================
// Charts & Breakdown
// ============================
let overviewChart;

function monthKey(dateStr) {
  const parts = dateStr.includes('-') ? dateStr.split('-') : [];
  if (parts.length === 3) {
    if (parts[0].length === 4) return `${parts[0]}-${parts[1]}`;
    return `${parts[2]}-${parts[1]}`;
  }
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function groupByMonth(list) {
  const map = {};
  list.forEach(t => {
    const k = monthKey(t.date);
    if (!map[k]) map[k] = { income: 0, expense: 0 };
    map[k][t.type] += Number(t.amount);
  });
  const entries = Object.entries(map).sort((a,b)=> a[0].localeCompare(b[0]));
  return entries;
}

function monthLabel(k) {
  const [y,m] = k.split('-');
  const d = new Date(Number(y), Number(m)-1, 1);
  return d.toLocaleString('en-US', { month: 'short' });
}

function getMonthFiltered(list) {
  const sel = monthFilterSelect?.value || 'all';
  if (sel === 'all') return list;
  return list.filter(t => monthKey(t.date) === sel);
}

function renderOverviewChart() {
  const list = getMonthFiltered(transactions);
  const grouped = selIsAll() ? groupByMonth(list) : groupByMonth(list);
  const labels = grouped.map(([k]) => selIsAll() ? monthLabel(k) : monthLabel(k));
  const incomes = grouped.map(([,v]) => v.income);
  const expenses = grouped.map(([,v]) => v.expense);

  const ctx = document.getElementById('overviewChart');
  if (!ctx) return;
  const isMobile = window.innerWidth <= 768;
  const data = {
    labels,
    datasets: [
      { label: 'Income', data: incomes, backgroundColor: '#16a34a', borderColor: '#16a34a', borderWidth: 1, borderSkipped: false, borderRadius: 6, maxBarThickness: isMobile ? 18 : 36, categoryPercentage: 0.6, barPercentage: 0.9 },
      { label: 'Expense', data: expenses, backgroundColor: '#ef4444', borderColor: '#ef4444', borderWidth: 1, borderSkipped: false, borderRadius: 6, maxBarThickness: isMobile ? 18 : 36, categoryPercentage: 0.6, barPercentage: 0.9 }
    ]
  };
  const maxY = Math.max(0, ...incomes, ...expenses);
  const roundedMax = Math.max(1000, Math.ceil(maxY / 1000) * 1000);
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: true, labels: { color: getComputedStyle(document.body).getPropertyValue('--muted').trim(), font: { size: isMobile ? 10 : 12 } } },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${INR.format(ctx.parsed.y || 0)}`
        }
      }
    },
    scales: {
      x: { ticks: { color: getComputedStyle(document.body).getPropertyValue('--muted').trim(), maxRotation: 0, autoSkip: true }, grid: { display:false } },
      y: { beginAtZero: true, suggestedMax: roundedMax, grace: '10%', ticks: { color: getComputedStyle(document.body).getPropertyValue('--muted').trim(), callback: (v) => NUM.format(v) }, grid: { color: 'rgba(148,163,184,0.2)' } }
    }
  };
  if (overviewChart) { overviewChart.data = data; overviewChart.options = options; overviewChart.update(); }
  else { overviewChart = new Chart(ctx, { type: 'bar', data, options }); }
}

function selIsAll(){ return (monthFilterSelect?.value || 'all') === 'all'; }

function renderBreakdown() {
  const container = document.getElementById('breakdownList');
  if (!container) return;
  const list = getMonthFiltered(transactions).filter(t => t.type === 'expense');
  const totals = {};
  list.forEach(t => { totals[t.category] = (totals[t.category] || 0) + Number(t.amount); });
  const entries = Object.entries(totals).sort((a,b)=> b[1]-a[1]);
  container.innerHTML = '';
  const breakdownCard = container.closest('.card');
  if (!entries.length) {
    if (breakdownCard) breakdownCard.style.display = 'none';
    return;
  } else if (breakdownCard) {
    breakdownCard.style.display = '';
  }
  const max = Math.max(1, ...entries.map(([,v])=>v));
  entries.forEach(([name, amt]) => {
    const row = document.createElement('div');
    row.className = 'breakdown-row';
    row.innerHTML = `
      <div class="breakdown-name">${name}</div>
      <div class="breakdown-amount">${INR.format(amt)}</div>
      <div class="progress"><span style="width:${(amt/max)*100}%"></span></div>
    `;
    container.appendChild(row);
  });
}

// Show charts only when data exists. Returns true if it changed from hidden to visible.
function toggleChartsVisibility(){
  if (!chartsSection) return false;
  const shouldShow = transactions.length > 0;
  const wasHidden = chartsSection.style.display === 'none' || getComputedStyle(chartsSection).display === 'none';
  chartsSection.style.display = shouldShow ? '' : 'none';
  return shouldShow && wasHidden;
}

function refreshAnalytics(){
  const becameVisible = toggleChartsVisibility();
  const renderAll = () => {
    renderOverviewChart();
    renderBreakdown();
    if (overviewChart) overviewChart.resize();
  };
  if (becameVisible) {
    // Wait one frame so layout is updated before Chart.js measures
    requestAnimationFrame(renderAll);
  } else {
    renderAll();
  }
}
function handleCategoryChange() {
  const isOther = categoryInput.value === 'Other';
  if (isOther) {
    categoryCustom.style.display = 'block';
    categoryCustom.focus();
  } else {
    categoryCustom.style.display = 'none';
    categoryCustom.value = '';
  }
}

// ============================
// Elements
// ============================
const form = document.getElementById('form');
const amountInput = document.getElementById('amount');
const typeInput = document.getElementById('type');
const categoryInput = document.getElementById('category');
const categoryCustom = document.getElementById('categoryCustom');
const dateInput = document.getElementById('date');
const noteInput = document.getElementById('note');

const transactionList = document.getElementById('transactionList');
const emptyState = document.getElementById('emptyState');
const exportCsvBtn = document.getElementById('exportCsv');
const confirmModal = document.getElementById('confirmModal');
const cancelDeleteBtn = document.getElementById('cancelDelete');
const confirmDeleteBtn = document.getElementById('confirmDelete');

const totalBalance = document.getElementById('totalBalance');
const totalIncome = document.getElementById('totalIncome');
const totalExpense = document.getElementById('totalExpense');
const themeToggle = document.getElementById('themeToggle');
const monthFilterSelect = document.getElementById('monthFilter');

const filterType = document.getElementById('filterType');
const searchInput = document.getElementById('search');
const chartsSection = document.querySelector('.charts');

// ============================
// State
// ============================
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];

// ============================
// Functions
// ============================

// Save transactions to localStorage
function saveTransactions() {
  localStorage.setItem('transactions', JSON.stringify(transactions));
}

// Generate unique ID
function generateID() {
  return 'tx_' + Date.now();
}

// Render transaction list
function renderTransactions(filtered = transactions) {
  transactionList.innerHTML = '';

  if (filtered.length === 0) {
    emptyState.style.display = 'block';
    return;
  } else {
    emptyState.style.display = 'none';
  }

  filtered.forEach(tx => {
    const li = document.createElement('li');
    li.classList.add('transaction', tx.type);

    li.innerHTML = `
      <div class="transaction-details">
        <strong>${tx.category}</strong>
        <span>${tx.note || ''}</span>
        <span>${tx.date}</span>
      </div>
      <div class="amount ${tx.type}">${INR.format(tx.amount)}</div>
      <button class="delete-btn" onclick="openConfirm('${tx.id}')" title="Delete" aria-label="Delete transaction">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M9 3h6a1 1 0 0 1 1 1v1h4a1 1 0 1 1 0 2h-1.05l-1.01 12.12A3 3 0 0 1 14.95 23h-5.9a3 3 0 0 1-2.99-2.88L5.05 7H4a1 1 0 1 1 0-2h4V4a1 1 0 0 1 1-1Zm1 3h4V5h-4v1Zm-2.95 1 1 12a1 1 0 0 0 .99.9h5.92a1 1 0 0 0 .99-.9l1-12H7.05ZM10 10a1 1 0 0 1 1 1v7a1 1 0 1 1-2 0v-7a1 1 0 0 1 1-1Zm4 0a1 1 0 0 1 1 1v7a1 1 0 1 1-2 0v-7a1 1 0 0 1 1-1Z"/>
        </svg>
      </button>
    `;

    transactionList.appendChild(li);
  });
}

// Update totals
function updateSummary() {
  const income = transactions
    .filter(tx => tx.type === 'income')
    .reduce((acc, tx) => acc + Number(tx.amount), 0);

  const expense = transactions
    .filter(tx => tx.type === 'expense')
    .reduce((acc, tx) => acc + Number(tx.amount), 0);

  const balance = income - expense;

  totalIncome.textContent = INR.format(income);
  totalExpense.textContent = INR.format(expense);
  totalBalance.textContent = INR.format(balance);
}

// Add transaction
function addTransaction(e) {
  e.preventDefault();

  const amount = amountInput.value.trim();
  const type = typeInput.value;
  const selectedCategory = categoryInput.value;
  const date = dateInput.value;
  const note = noteInput.value.trim();

  if (!amount || !type || !selectedCategory || !date) {
    alert('Please fill in all required fields!');
    return;
  }

  let category = selectedCategory;
  if (selectedCategory === 'Other') {
    const custom = categoryCustom.value.trim();
    if (!custom) {
      alert('Please enter a category for "Other".');
      categoryCustom.focus();
      return;
    }
    category = custom;
  }

  const newTx = {
    id: generateID(),
    amount: Number(amount),
    type,
    category,
    note,
    date
  };

  transactions.push(newTx);
  saveTransactions();
  renderTransactions();
  updateSummary();
  form.reset();
  populateCategories();
  populateMonths();
  refreshAnalytics();
}

// Delete transaction
function deleteTransaction(id) {
  transactions = transactions.filter(tx => tx.id !== id);
  saveTransactions();
  renderTransactions();
  updateSummary();
  populateMonths();
  refreshAnalytics();
}

// Filter & Search
function applyFilters() {
  renderTransactions(getUIFiltered());
}

// ============================
// Theme & Month Filter
// ============================
function applyTheme(theme) {
  if (theme === 'dark') {
    document.body.classList.add('dark');
    themeToggle.textContent = '☀️';
  } else {
    document.body.classList.remove('dark');
    themeToggle.textContent = '🌙';
  }
}

function initTheme() {
  const saved = localStorage.getItem('theme') || 'light';
  applyTheme(saved);
}

function toggleTheme() {
  const next = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  applyTheme(next);
}

function monthKey(dateStr) {
  // expects yyyy-mm-dd or dd-mm-yyyy -> normalize
  const parts = dateStr.includes('-') ? dateStr.split('-') : [];
  if (parts.length === 3) {
    // try to detect format
    if (parts[0].length === 4) {
      return `${parts[0]}-${parts[1]}`; // yyyy-mm
    }
    // dd-mm-yyyy
    return `${parts[2]}-${parts[1]}`;
  }
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function populateMonths() {
  const months = new Set(transactions.map(t => monthKey(t.date)));
  const opts = ['all', ...Array.from(months).sort()];
  monthFilterSelect.innerHTML = '';
  opts.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v;
    opt.textContent = v === 'all' ? 'All Months' : v;
    monthFilterSelect.appendChild(opt);
  });
}

function filterByMonth() {
  renderTransactions(getUIFiltered());
  refreshAnalytics();
}

// ============================
// Export CSV (current filters + month)
// ============================
function getUIFiltered() {
  let list = getMonthFiltered(transactions);
  const type = filterType.value.toLowerCase();
  const query = searchInput.value.toLowerCase();
  if (type !== 'all') list = list.filter(tx => tx.type === type);
  if (query) {
    list = list.filter(tx =>
      tx.category.toLowerCase().includes(query) ||
      (tx.note && tx.note.toLowerCase().includes(query))
    );
  }
  return list;
}

function exportCurrentCsv() {
  const rows = getUIFiltered();
  if (!rows.length) { alert('No transactions to export for the selected filters.'); return; }
  const header = ['Date','Type','Category','Note','Amount'];
  const data = rows.map(r => [r.date, r.type, escapeCsv(r.category), escapeCsv(r.note||''), r.amount]);
  const csv = [header, ...data].map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const suffix = (monthFilterSelect?.value || 'all').replace(/\s+/g,'_');
  a.href = url;
  a.download = `transactions_${suffix}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsv(val){
  const s = String(val).replace(/"/g,'""');
  if (/[",\n]/.test(s)) return '"'+s+'"';
  return s;
}

// ============================
// Delete confirmation modal
// ============================
let pendingDeleteId = null;
function openConfirm(id){
  pendingDeleteId = id;
  if (confirmModal) confirmModal.style.display = 'grid';
}
function closeConfirm(){ if (confirmModal) confirmModal.style.display = 'none'; }

// ============================
// Resize handling (debounced)
// ============================
function debounce(fn, wait){
  let t;
  return function(){
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, arguments), wait);
  };
}

// ============================
// Event Listeners
// ============================
form.addEventListener('submit', addTransaction);
filterType.addEventListener('input', applyFilters);
searchInput.addEventListener('input', applyFilters);
if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
if (monthFilterSelect) monthFilterSelect.addEventListener('change', filterByMonth);
typeInput.addEventListener('change', populateCategories);
categoryInput.addEventListener('change', handleCategoryChange);
if (exportCsvBtn) exportCsvBtn.addEventListener('click', exportCurrentCsv);
if (cancelDeleteBtn) cancelDeleteBtn.addEventListener('click', closeConfirm);
if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', () => {
  if (pendingDeleteId) {
    deleteTransaction(pendingDeleteId);
    pendingDeleteId = null;
  }
  closeConfirm();
});

// Re-render chart on window resize (debounced)
window.addEventListener('resize', debounce(() => {
  renderOverviewChart();
}, 150));

// ============================
// Initialize
// ============================
initTheme();
renderTransactions();
updateSummary();
populateMonths();
populateCategories();
refreshAnalytics();
