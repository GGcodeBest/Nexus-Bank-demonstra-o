import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  getDocs,
  serverTimestamp,
  runTransaction,
  deleteDoc
} from 'https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const STORAGE_KEY = 'nexus_bank_demo_v1';

const hasFirebaseConfig = !Object.values(firebaseConfig).some(
  v => String(v).startsWith('SUA_') || String(v).includes('SEU_PROJETO')
);

let auth = null;
let db = null;
if (hasFirebaseConfig) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

const investAssets = [
  { id: 'cdb1', name: 'CDB Nexus 110% CDI', sub: 'Renda Fixa', cat: 'rf', price: 100.00, series: { '1d': [100, 100.1, 100.2, 100.3, 100.4], '7d': [99.4, 99.6, 99.8, 100.1, 100.4], '30d': [97.8, 98.4, 99.0, 99.7, 100.4] } },
  { id: 'cdi1', name: 'Tesouro CDI', sub: 'Renda Fixa', cat: 'rf', price: 150.00, series: { '1d': [150, 150.05, 150.1, 150.15, 150.2], '7d': [149.1, 149.4, 149.7, 150.0, 150.2], '30d': [147.0, 148.0, 148.9, 149.6, 150.2] } },
  { id: 'petr4', name: 'PETR4 - Petrobras', sub: 'Ação B3', cat: 'acoes', price: 38.50, series: { '1d': [38.1, 38.0, 38.3, 38.4, 38.5], '7d': [37.2, 37.9, 37.6, 38.1, 38.5], '30d': [35.4, 36.8, 36.1, 37.7, 38.5] } },
  { id: 'vale3', name: 'VALE3 - Vale', sub: 'Ação B3', cat: 'acoes', price: 61.20, series: { '1d': [62.0, 61.8, 61.5, 61.4, 61.2], '7d': [63.5, 62.9, 62.2, 61.7, 61.2], '30d': [65.1, 64.0, 63.1, 62.0, 61.2] } },
  { id: 'ivvb11', name: 'IVVB11 - S&P 500', sub: 'ETF', cat: 'etf', price: 325.00, series: { '1d': [322, 323, 324, 324.5, 325], '7d': [316, 319, 321, 323, 325], '30d': [304, 311, 317, 321, 325] } },
  { id: 'bova11', name: 'BOVA11 - Ibovespa', sub: 'ETF', cat: 'etf', price: 128.40, series: { '1d': [127.8, 128.0, 127.9, 128.2, 128.4], '7d': [126.1, 127.0, 126.8, 127.7, 128.4], '30d': [123.5, 125.0, 126.2, 127.4, 128.4] } },
  { id: 'btc', name: 'Bitcoin (BTC)', sub: 'Cripto', cat: 'cripto', price: 250.00, series: { '1d': [244, 249, 246, 252, 250], '7d': [228, 239, 235, 246, 250], '30d': [205, 224, 219, 241, 250] } },
  { id: 'eth', name: 'Ethereum (ETH)', sub: 'Cripto', cat: 'cripto', price: 120.00, series: { '1d': [123, 122, 121, 120.5, 120], '7d': [127, 125, 124, 122, 120], '30d': [132, 129, 126, 123, 120] } }
];

const serviceConfigs = {
  loan: { title: 'Simulador de Empréstimo Pessoal', subtitle: 'Cálculo ilustrativo: taxa simulada de 2,49% a.m. • sem oferta de crédito', amountLabel: 'Valor desejado (R$)', termLabel: 'Parcelas', options: [6, 12, 24, 36], unit: 'x', defaultAmount: 5000, action: 'Contratar empréstimo' },
  consorcio: { title: 'Simulador de Consórcio', subtitle: 'Sem juros • Taxa adm. simulada 14%', amountLabel: 'Crédito desejado (R$)', termLabel: 'Prazo (meses)', options: [24, 48, 60, 80], unit: 'm', defaultAmount: 30000, action: 'Iniciar cota' },
  caixinha: { title: 'Simulador Caixinhas', subtitle: 'Rendimento simulado: 100% CDI', amountLabel: 'Guardar da conta (R$)', termLabel: 'Horizonte (meses)', options: [3, 6, 12, 24], unit: 'm', defaultAmount: 1000, action: 'Guardar na Caixinha' },
  recarga: { title: 'Recarga de Celular', subtitle: 'Bônus simulado de 10% em dados', amountLabel: 'Valor da recarga (R$)', termLabel: 'Validade (dias)', options: [15, 30, 60], unit: 'd', defaultAmount: 30, action: 'Recarregar agora' },
  seguro: { title: 'Simulador de Seguros', subtitle: 'Cobertura contra roubo, furto e danos', amountLabel: 'Valor coberto (R$)', termLabel: 'Vigência (meses)', options: [6, 12, 24], unit: 'm', defaultAmount: 2500, action: 'Ativar seguro' }
};

const defaultState = {
  loggedIn: false, demoMode: true, userEmail: 'gustavo@exemplo.test', userName: 'Gustavo', fullName: 'Gustavo Inácio',
  balance: 12450.00, hideBalance: false, notificationsRead: false, cardLocked: false, cardLimit: 6500,
  currentTxFilter: 'all', currentInvestFilter: 'all', investPeriod: '7d', activeService: 'loan', portfolio: [],
  transactions: [
    { id: 'seed-salary', title: 'Salário / Transferência', category: 'Renda', date: new Date().toISOString(), amount: 5200.00, type: 'in', status: 'concluída (demonstração)', note: 'Movimentação fictícia de exemplo.' },
    { id: 'seed-pix', title: 'Pix enviado - Posto Guarulhos', category: 'Transporte', date: new Date(Date.now() - 86400000).toISOString(), amount: 185.50, type: 'out', status: 'concluída (demonstração)', note: 'Movimentação fictícia de exemplo.' },
    { id: 'seed-market', title: 'Mercado Livre', category: 'Compras', date: new Date(Date.now() - 172800000).toISOString(), amount: 340.00, type: 'out', status: 'concluída (demonstração)', note: 'Movimentação fictícia de exemplo.' },
    { id: 'seed-card', title: 'Compra Nexus Black • exemplo', category: 'Cartões', date: new Date(Date.now() - 259200000).toISOString(), amount: 1284.90, type: 'out', status: 'concluída (demonstração)', note: 'Compra fictícia para exemplo do limite.' }
  ],
  notifications: [
    { id: 'welcome-1', title: 'Bem-vindo ao modo demonstração', message: 'Os dados e operações deste protótipo são ilustrativos.', date: new Date().toISOString(), read: false },
    { id: 'welcome-2', title: 'Sua privacidade', message: 'Não insira dados bancários reais neste aplicativo.', date: new Date().toISOString(), read: false }
  ],
  goals: [],
  scheduledOperations: []
};

let state = loadState();
if (auth) {
  state.loggedIn = false;
  state.demoMode = true;
}
let pendingInvestAsset = null;
let authMode = 'login';
let firebaseUser = null;
let pendingOperation = null;
let transactionSearch = '';
let isCommittingOperation = false;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return {
      ...defaultState,
      ...saved,
      transactions: Array.isArray(saved.transactions) ? saved.transactions : defaultState.transactions,
      notifications: Array.isArray(saved.notifications) ? saved.notifications : defaultState.notifications,
      goals: Array.isArray(saved.goals) ? saved.goals : [],
      scheduledOperations: Array.isArray(saved.scheduledOperations) ? saved.scheduledOperations : []
    };
  }
  catch { return { ...defaultState }; }
}
function saveState() {
  if (!firebaseUser) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
function formatCurrency(v) { return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
function formatPixAmount(cents) { return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function parsePixAmount(value) {
  const digits = value.replace(/\D/g, '');
  return digits ? Number(digits) / 100 : NaN;
}
function updatePixAmount(input, cents, digitPosition) {
  const safeCents = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, cents));
  input.value = safeCents ? formatPixAmount(safeCents) : '';
  let cursor = input.value.length;
  if (digitPosition !== undefined) {
    cursor = 0;
    let digitsSeen = 0;
    while (cursor < input.value.length && digitsSeen < digitPosition) {
      if (/\d/.test(input.value[cursor])) digitsSeen += 1;
      cursor += 1;
    }
  }
  input.setSelectionRange(cursor, cursor);
}
function asDate(value) {
  if (value && typeof value.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    const [day, month, year] = value.split('/');
    return new Date(Number(year), Number(month) - 1, Number(day));
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
}
function formatDateTime(value) {
  return asDate(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
function getInitials(name) {
  const parts = String(name || 'GN').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || 'G') + (parts[1]?.[0] || parts[0]?.[1] || 'N')).toUpperCase();
}
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => t.classList.add('hidden'), 2800);
}
function triggerLoader(ms = 650) {
  const el = document.getElementById('loading-overlay');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.classList.remove('hidden', 'fade-out');
  setTimeout(() => {
    el.classList.add('fade-out');
    setTimeout(() => el.classList.add('hidden'), reducedMotion ? 0 : 320);
  }, reducedMotion ? 0 : ms);
}
function setAuthMode(mode) {
  authMode = mode === 'signup' ? 'signup' : 'login';
  const isSignup = authMode === 'signup';
  document.querySelectorAll('.auth-tab').forEach(btn => {
    const active = btn.dataset.authMode === authMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.getElementById('signup-fields').classList.toggle('hidden', !isSignup);
  document.getElementById('signup-confirm-group').classList.toggle('hidden', !isSignup);
  document.getElementById('forgot-password-btn').classList.toggle('hidden', isSignup);
  document.getElementById('auth-password').setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
  document.getElementById('auth-submit-btn').innerHTML = isSignup
    ? '<span>Criar conta</span><i class="fa-solid fa-arrow-right"></i>'
    : '<span>Entrar na conta</span><i class="fa-solid fa-arrow-right"></i>';
}
function mapAuthError(code) {
  const errors = {
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/invalid-email': 'Digite um e-mail válido.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'Conta não encontrada.'
  };
  return errors[code] || 'Não foi possível concluir a autenticação.';
}
async function syncUserFirestore(user) {
  if (!db || !user) return;
  state.balance = defaultState.balance;
  state.cardLimit = defaultState.cardLimit;
  state.cardLocked = false;
  state.transactions = [];
  state.notifications = [];
  state.goals = [];
  state.portfolio = [];
  state.fullName = user.email ? user.email.split('@')[0] : 'Cliente';
  state.userName = state.fullName.split(' ')[0];
  state.userEmail = user.email || '';
  const [userSnap, accSnap] = await Promise.all([getDoc(doc(db, 'users', user.uid)), getDoc(doc(db, 'accounts', user.uid))]);
  if (userSnap.exists()) {
    const data = userSnap.data();
    state.fullName = data.fullName || state.fullName;
    state.userName = (data.fullName || user.email || 'Cliente').split(' ')[0];
  }
  state.userEmail = user.email || state.userEmail;
  if (accSnap.exists()) {
    const acc = accSnap.data();
    state.balance = typeof acc.balance === 'number' ? acc.balance : defaultState.balance;
    state.cardLimit = typeof acc.cardLimit === 'number' ? acc.cardLimit : defaultState.cardLimit;
    state.cardLocked = Boolean(acc.cardLocked);
  }
  const txSnap = await getDocs(collection(db, 'users', user.uid, 'transactions'));
  state.transactions = txSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const [notificationSnap, goalSnap] = await Promise.all([
    getDocs(collection(db, 'users', user.uid, 'notifications')),
    getDocs(collection(db, 'users', user.uid, 'goals'))
  ]);
  state.notifications = notificationSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  state.goals = goalSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const investmentSnap = await getDocs(collection(db, 'users', user.uid, 'investments'));
  state.portfolio = investmentSnap.docs.map(d => {
    const investment = d.data();
    return { id: d.id, name: investment.name, qty: Number(investment.qty || 0), total: Number(investment.invested || 0) };
  });
}

function buildSparklineSVG(values, stroke = '#ff4d5a') {
  const w = 320, h = 64, pad = 6;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(pad + (i / (values.length - 1)) * (w - pad * 2)).toFixed(1)},${(h - pad - ((v - min) / span) * (h - pad * 2)).toFixed(1)}`);
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polygon points="${pts.join(' ')} ${w - pad},${h - pad} ${pad},${h - pad}" fill="${stroke}" fill-opacity="0.16" /><polyline fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts.join(' ')}" /></svg>`;
}
function calcDelta(values) { return ((values[values.length - 1] - values[0]) / values[0]) * 100; }
function setInvestPeriod(period) { state.investPeriod = period; saveState(); document.querySelectorAll('.period-btn').forEach(b => b.classList.toggle('active', b.dataset.period === period)); renderInvestCatalog(); renderPortfolioChart(); }
function renderPortfolioChart() {
  const total = state.portfolio.reduce((s, i) => s + i.total, 0);
  const base = total > 0 ? total : 1000;
  const mult = state.investPeriod === '1d' ? [1, 1.004, 1.002, 1.009, 1.012] : state.investPeriod === '30d' ? [0.91, 0.94, 0.97, 1.02, 1.078] : [0.954, 0.968, 0.975, 0.992, 1.048];
  const series = mult.map(m => base * m);
  const delta = calcDelta(series);
  const badge = document.getElementById('portfolio-delta-badge');
  badge.textContent = `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}% (${state.investPeriod.toUpperCase()})`;
  badge.className = `chip ${delta >= 0 ? '' : 'down'}`;
  document.getElementById('portfolio-chart-wrap').innerHTML = buildSparklineSVG(series, delta >= 0 ? '#ff4d5a' : '#f87171');
}
function renderInvestCatalog() {
  const wrap = document.getElementById('invest-catalog');
  if (!wrap) return;
  const list = state.currentInvestFilter === 'all' ? investAssets : investAssets.filter(a => a.cat === state.currentInvestFilter);
  wrap.innerHTML = list.map(asset => {
    const vals = asset.series[state.investPeriod] || asset.series['7d'];
    const delta = calcDelta(vals), up = delta >= 0;
    return `<div class="asset-card"><div class="asset-top"><div><strong>${asset.name}</strong><div class="muted small">${asset.sub} • Ref. ${formatCurrency(asset.price)}</div></div><div style="text-align:right;"><div class="asset-delta ${up ? 'up' : 'down'}">${up ? '+' : ''}${delta.toFixed(2)}%</div><button type="button" class="invest-btn" style="margin-top:6px;" onclick="openInvestModal('${asset.id}')">Simular</button></div></div><div class="chart-box">${buildSparklineSVG(vals, up ? '#ff4d5a' : '#f87171')}</div></div>`;
  }).join('');
}
function openInvestSheet() { document.getElementById('invest-sheet').classList.remove('hidden'); }
function closeInvestSheet() { document.getElementById('invest-sheet').classList.add('hidden'); }
function pickCategoryFromSheet(cat) { state.currentInvestFilter = cat; saveState(); document.querySelectorAll('.invest-filter').forEach(b => b.classList.toggle('active', b.dataset.cat === cat)); renderInvestCatalog(); closeInvestSheet(); }
function setPixMode(mode) { document.querySelectorAll('.pix-mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode)); document.getElementById('pix-panel-key').classList.toggle('hidden', mode !== 'key'); document.getElementById('pix-panel-qr').classList.toggle('hidden', mode !== 'qr'); document.getElementById('pix-panel-boleto').classList.toggle('hidden', mode !== 'boleto'); }
function createId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function isValidDemoAmount(amount, allowOverBalance = false) {
  if (!Number.isFinite(amount) || amount <= 0 || (!allowOverBalance && amount > state.balance)) {
    showToast(allowOverBalance ? 'Informe um valor válido.' : 'Informe um valor válido dentro do saldo demonstrativo.');
    return false;
  }
  return true;
}
function validatePixKey(type, value) {
  const key = value.trim();
  if (type === 'E-mail') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key);
  if (type === 'CPF') return /^\d{11}$/.test(key.replace(/\D/g, ''));
  if (type === 'CNPJ') return /^\d{14}$/.test(key.replace(/\D/g, ''));
  if (type === 'Celular') return /^\+?\d{10,13}$/.test(key.replace(/[^\d+]/g, ''));
  if (type === 'Aleatória') return key.length >= 8 && key.length <= 80;
  return false;
}
function reviewOperation(operation) {
  if (pendingOperation) return;
  if (!isValidDemoAmount(operation.amount, operation.type === 'in')) return;
  pendingOperation = { ...operation, id: createId() };
  document.getElementById('operation-review-title').textContent = operation.title;
  document.getElementById('operation-review-description').textContent = `${operation.description} • ${formatCurrency(operation.amount)}`;
  document.getElementById('operation-review-reference').textContent = `ID demonstrativo: ${pendingOperation.id}`;
  document.getElementById('operation-review-modal').classList.remove('hidden');
}
function closeOperationReview() {
  pendingOperation = null;
  document.getElementById('operation-review-modal').classList.add('hidden');
}
async function commitDemoOperation(operation) {
  if (isCommittingOperation) throw new Error('Uma operação já está em andamento.');
  const cents = Math.round(operation.amount * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Valor de operação inválido.');
  isCommittingOperation = true;
  try {
    const now = new Date().toISOString();
    const id = operation.id || createId();
    const transaction = {
      id, title: operation.description, category: operation.category || 'Outros',
      date: now, amount: cents / 100, type: operation.type,
      status: 'concluída (demonstração)', note: operation.note || '',
      operationId: id, balanceBefore: state.balance,
      balanceAfter: state.balance + (operation.type === 'in' ? 1 : -1) * (cents / 100)
    };
    if (transaction.balanceAfter < 0) throw new Error('Saldo demonstrativo insuficiente.');
    const notification = {
      id: createId(), title: 'Operação demonstrativa registrada',
      message: `${transaction.title}: ${formatCurrency(transaction.amount)}.`,
      date: now, read: false
    };
    const nextState = {
      ...state,
      balance: transaction.balanceAfter,
      transactions: [transaction, ...state.transactions],
      notifications: [notification, ...(state.notifications || [])]
    };
    if (operation.investment) {
      const { id: assetId, name, qty } = operation.investment;
      const current = state.portfolio.find(item => item.id === assetId);
      const updated = current
        ? { ...current, qty: Number((current.qty + qty).toFixed(4)), total: Number((current.total + transaction.amount).toFixed(2)) }
        : { id: assetId, name, qty: Number(qty.toFixed(4)), total: transaction.amount };
      nextState.portfolio = current ? state.portfolio.map(item => item.id === assetId ? updated : item) : [...state.portfolio, updated];
    }
    if (operation.goalChange) {
      const goal = state.goals.find(item => item.id === operation.goalChange.id);
      if (!goal) throw new Error('Objetivo não encontrado.');
      const saved = Math.round((Number(goal.saved) + operation.goalChange.delta) * 100) / 100;
      if (saved < 0 || saved > Number(goal.target)) throw new Error('O valor ultrapassa o saldo ou a meta do objetivo.');
      nextState.goals = state.goals.map(item => item.id === goal.id ? { ...item, saved, updatedAt: now } : item);
    }

    if (firebaseUser && db) {
      const accountRef = doc(db, 'accounts', firebaseUser.uid);
      const transactionRef = doc(db, 'users', firebaseUser.uid, 'transactions', id);
      const notificationRef = doc(db, 'users', firebaseUser.uid, 'notifications', notification.id);
      const investmentRef = operation.investment
        ? doc(db, 'users', firebaseUser.uid, 'investments', operation.investment.id) : null;
      const goalRef = operation.goalChange
        ? doc(db, 'users', firebaseUser.uid, 'goals', operation.goalChange.id) : null;
      await runTransaction(db, async firestoreTransaction => {
        const accountSnapshot = await firestoreTransaction.get(accountRef);
        const existingTransaction = await firestoreTransaction.get(transactionRef);
        const investmentSnapshot = investmentRef ? await firestoreTransaction.get(investmentRef) : null;
        const goalSnapshot = goalRef ? await firestoreTransaction.get(goalRef) : null;
        if (!accountSnapshot.exists()) throw new Error('Conta demonstrativa não encontrada.');
        if (existingTransaction.exists()) throw new Error('Esta operação já foi registrada.');
        const balance = Number(accountSnapshot.data().balance);
        const nextBalance = balance + (operation.type === 'in' ? 1 : -1) * (cents / 100);
        if (!Number.isFinite(balance) || nextBalance < 0) throw new Error('Saldo demonstrativo insuficiente.');
        transaction.balanceBefore = balance;
        transaction.balanceAfter = nextBalance;
        nextState.balance = nextBalance;
        firestoreTransaction.update(accountRef, { balance: nextBalance, updatedAt: serverTimestamp() });
        firestoreTransaction.set(transactionRef, transaction);
        firestoreTransaction.set(notificationRef, notification);
        if (investmentRef && operation.investment) {
          const previous = investmentSnapshot.exists() ? investmentSnapshot.data() : { qty: 0, invested: 0 };
          firestoreTransaction.set(investmentRef, {
            name: operation.investment.name,
            qty: Number((Number(previous.qty || 0) + operation.investment.qty).toFixed(4)),
            invested: Number((Number(previous.invested || 0) + transaction.amount).toFixed(2)),
            updatedAt: serverTimestamp()
          });
        }
        if (goalRef && operation.goalChange) {
          if (!goalSnapshot.exists()) throw new Error('Objetivo não encontrado.');
          const saved = Number(goalSnapshot.data().saved || 0) + operation.goalChange.delta;
          if (saved < 0 || saved > Number(goalSnapshot.data().target)) throw new Error('O valor ultrapassa o saldo ou a meta do objetivo.');
          firestoreTransaction.update(goalRef, { saved, updatedAt: serverTimestamp() });
          nextState.goals = nextState.goals.map(item => item.id === operation.goalChange.id ? { ...item, saved } : item);
        }
      });
    } else {
      const previousState = state;
      state = nextState;
      try { saveState(); }
      catch (error) { state = previousState; throw error; }
    }

    state = nextState;
    loadDashboardData();
    renderTransactions('statement-list', state.currentTxFilter);
    renderNotifications();
    return transaction;
  } finally {
    isCommittingOperation = false;
  }
}
async function confirmReviewedOperation() {
  if (!pendingOperation || isCommittingOperation) return;
  const operation = pendingOperation;
  const confirmButton = document.getElementById('operation-review-confirm');
  confirmButton.disabled = true;
  confirmButton.textContent = 'Registrando...';
  try {
    const transaction = await commitDemoOperation(operation);
    if (operation.investment) closeInvestModal();
    if (operation.formId) document.getElementById(operation.formId)?.reset();
    if (operation.clearFields) operation.clearFields.forEach(id => { document.getElementById(id).value = ''; });
    if (operation.goalChange) renderGoals();
    closeOperationReview();
    showReceipt(transaction);
  } catch (error) {
    console.error('Falha ao registrar operação demonstrativa:', error);
    showToast(error.message || 'Não foi possível registrar a operação.');
  } finally {
    confirmButton.disabled = false;
    confirmButton.textContent = 'Confirmar simulação';
  }
}
function showReceipt(transaction) {
  document.getElementById('receipt-title').textContent = transaction.title;
  document.getElementById('receipt-amount').textContent = formatCurrency(transaction.amount);
  document.getElementById('receipt-date').textContent = formatDateTime(transaction.date);
  document.getElementById('receipt-reference').textContent = transaction.operationId;
  document.getElementById('receipt-modal').classList.remove('hidden');
}
function closeReceipt() { document.getElementById('receipt-modal').classList.add('hidden'); }
async function submitPixForm(event) {
  event.preventDefault();
  const type = document.getElementById('pix-key-type').value;
  const key = document.getElementById('pix-key').value.trim();
  const receiver = document.getElementById('pix-receiver').value.trim();
  const amount = parsePixAmount(document.getElementById('pix-amount').value);
  if (!validatePixKey(type, key)) { showToast('A chave não corresponde ao tipo selecionado. Use uma chave fictícia válida.'); return; }
  if (!receiver || receiver.length > 100) { showToast('Informe um nome de recebedor válido.'); return; }
  if (!isValidDemoAmount(amount)) return;
  reviewOperation({ title: 'Revisar Pix demonstrativo', description: `Pix para ${receiver}`, category: 'Pix', type: 'out', amount, note: `Chave fictícia (${type})`, formId: 'pix-form' });
}
function payQrCode() {
  const amount = Number(document.getElementById('qr-amount').value);
  const payload = document.getElementById('qr-payload').value.trim();
  if (payload.length < 8 || payload.length > 512) { showToast('Informe um código de demonstração válido.'); return; }
  if (!isValidDemoAmount(amount)) return;
  reviewOperation({ title: 'Revisar pagamento Pix demonstrativo', description: 'Pagamento por código fictício', category: 'Pix', type: 'out', amount, note: 'Código Pix fictício', clearFields: ['qr-payload', 'qr-amount'] });
}
function payBoleto() {
  const amount = Number(document.getElementById('boleto-amount').value);
  const code = document.getElementById('boleto-code').value.replace(/\s/g, '');
  if (code.length < 8 || code.length > 60) { showToast('Informe uma linha digitável fictícia válida.'); return; }
  if (!isValidDemoAmount(amount)) return;
  reviewOperation({ title: 'Revisar boleto demonstrativo', description: 'Pagamento de boleto fictício', category: 'Contas', type: 'out', amount, note: 'Boleto fictício', clearFields: ['boleto-code', 'boleto-amount'] });
}

function selectService(key) {
  state.activeService = key; saveState();
  const cfg = serviceConfigs[key];
  document.querySelectorAll('.svc-tab').forEach(b => b.classList.toggle('active', b.dataset.svc === key));
  document.getElementById('svc-title').textContent = cfg.title;
  document.getElementById('svc-subtitle').textContent = cfg.subtitle;
  document.getElementById('svc-amount-label').textContent = cfg.amountLabel;
  document.getElementById('svc-term-label').textContent = cfg.termLabel;
  document.getElementById('svc-action-btn').textContent = 'Revisar simulação';
  document.getElementById('svc-amount').value = cfg.defaultAmount;
  document.getElementById('svc-term').innerHTML = cfg.options.map(o => `<option value="${o}">${o}${cfg.unit === 'x' ? 'x' : cfg.unit === 'd' ? ' dias' : ' meses'}</option>`).join('');
  renderServiceSimulation();
}
function renderServiceSimulation() {
  const key = state.activeService, amt = Math.max(0, parseFloat(document.getElementById('svc-amount').value) || 0), term = Math.max(1, parseInt(document.getElementById('svc-term').value, 10) || 1), box = document.getElementById('svc-sim-box');
  if (key === 'loan') { const r = 0.0249, pmt = (amt * r) / (1 - Math.pow(1 + r, -term)); box.innerHTML = `<div class="sim-metric"><span class="muted small">Parcela</span><strong>${formatCurrency(pmt)}</strong></div><div class="sim-metric"><span class="muted small">Total a pagar</span><strong>${formatCurrency(pmt * term)}</strong></div>`; }
  else if (key === 'consorcio') { const total = amt * 1.14; box.innerHTML = `<div class="sim-metric"><span class="muted small">Parcela estimada</span><strong>${formatCurrency(total / term)}</strong></div><div class="sim-metric"><span class="muted small">Crédito total</span><strong>${formatCurrency(amt)}</strong></div>`; }
  else if (key === 'caixinha') { const proj = amt * Math.pow(1 + 0.0092, term); box.innerHTML = `<div class="sim-metric"><span class="muted small">Rendimento est.</span><strong>+${formatCurrency(proj - amt)}</strong></div><div class="sim-metric"><span class="muted small">Valor final</span><strong>${formatCurrency(proj)}</strong></div>`; }
  else if (key === 'recarga') { box.innerHTML = `<div class="sim-metric"><span class="muted small">Bônus</span><strong>+${formatCurrency(amt * 0.1)}</strong></div><div class="sim-metric"><span class="muted small">Validade</span><strong>${term} dias</strong></div>`; }
  else { const prem = (amt * 0.018) / (term / 12); box.innerHTML = `<div class="sim-metric"><span class="muted small">Mensalidade</span><strong>${formatCurrency(prem)}</strong></div><div class="sim-metric"><span class="muted small">Cobertura</span><strong>${formatCurrency(amt)}</strong></div>`; }
}
function executeServiceAction() {
  const amount = Number(document.getElementById('svc-amount').value);
  if (!Number.isFinite(amount) || amount <= 0) { showToast('Informe um valor válido.'); return; }
  const isCreditSimulation = state.activeService === 'loan';
  reviewOperation({
    title: 'Revisar simulação de serviço',
    description: serviceConfigs[state.activeService].action,
    category: 'Serviços',
    type: isCreditSimulation ? 'in' : 'out',
    amount,
    note: 'Serviço fictício; nenhuma contratação ou cobrança real.'
  });
}

function switchTab(id) {
  const activateTab = () => {
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.target === id));
    document.getElementById(id)?.classList.add('active');
    if (id === 'tab-invest') { renderInvestCatalog(); renderPortfolio(); renderPortfolioChart(); }
    if (id === 'tab-services') selectService(state.activeService);
    if (id === 'tab-statement') renderTransactions('statement-list', state.currentTxFilter);
  };
  const activeTab = document.querySelector('.tab-content.active');
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canAnimateView = typeof document.startViewTransition === 'function' && !prefersReducedMotion;
  document.documentElement.classList.toggle('view-transitions', canAnimateView);
  if (canAnimateView && activeTab?.id !== id) document.startViewTransition(activateTab); else activateTab();
}
function getFilteredTransactions(filter = 'all') {
  const search = transactionSearch.trim().toLocaleLowerCase('pt-BR');
  const category = document.getElementById('statement-category')?.value || 'all';
  const from = document.getElementById('statement-from')?.value;
  const to = document.getElementById('statement-to')?.value;
  const sort = document.getElementById('statement-sort')?.value || 'date-desc';
  const list = state.transactions.filter(tx => {
    const date = asDate(tx.date);
    const searchable = `${tx.title || ''} ${tx.operationId || tx.id || ''} ${tx.category || ''}`.toLocaleLowerCase('pt-BR');
    return (filter === 'all' || tx.type === filter)
      && (category === 'all' || tx.category === category)
      && (!search || searchable.includes(search))
      && (!from || date >= new Date(`${from}T00:00:00`))
      && (!to || date <= new Date(`${to}T23:59:59.999`));
  });
  list.sort((a, b) => {
    if (sort === 'date-asc') return asDate(a.date) - asDate(b.date);
    if (sort === 'amount-desc') return b.amount - a.amount;
    if (sort === 'amount-asc') return a.amount - b.amount;
    return asDate(b.date) - asDate(a.date);
  });
  return list;
}
let statementPage = 1;
function renderTransactions(containerId, filter = 'all', limit = null) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const all = containerId === 'statement-list' ? getFilteredTransactions(filter) : [...state.transactions].sort((a, b) => asDate(b.date) - asDate(a.date));
  const pageSize = limit || 20;
  const list = containerId === 'statement-list' ? all.slice(0, statementPage * pageSize) : all.slice(0, limit || 4);
  container.replaceChildren();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'muted small';
    empty.textContent = 'Nenhuma movimentação corresponde aos filtros.';
    container.append(empty);
  }
  list.forEach(tx => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'transaction-item transaction-button';
    row.dataset.transactionId = String(tx.id);
    const info = document.createElement('span');
    info.className = 'tx-info';
    const title = document.createElement('strong');
    title.textContent = tx.title || 'Movimentação';
    const date = document.createElement('span');
    date.textContent = `${tx.category || 'Outros'} • ${formatDateTime(tx.date)}`;
    info.append(title, date);
    const amount = document.createElement('span');
    amount.className = `tx-amount ${tx.type === 'in' ? 'in' : 'out'}`;
    amount.textContent = `${tx.type === 'in' ? '+' : '−'} ${state.hideBalance ? '••••' : formatCurrency(tx.amount)}`;
    row.append(info, amount);
    container.append(row);
  });
  const moreButton = document.getElementById('statement-more-btn');
  if (moreButton) moreButton.classList.toggle('hidden', containerId !== 'statement-list' || list.length >= all.length);
}
function openTransactionDetails(id) {
  const tx = state.transactions.find(item => String(item.id) === String(id));
  if (!tx) return;
  document.getElementById('transaction-details-heading').textContent = tx.title || 'Movimentação';
  document.getElementById('transaction-details-status').textContent = tx.status || 'Concluída (demonstração)';
  const body = document.getElementById('transaction-details-body');
  body.replaceChildren();
  const fields = [
    ['Categoria', tx.category || 'Outros'],
    ['Tipo', tx.type === 'in' ? 'Entrada demonstrativa' : 'Saída demonstrativa'],
    ['Valor', formatCurrency(tx.amount)],
    ['Data e hora', formatDateTime(tx.date)],
    ['Identificador', tx.operationId || tx.id],
    ['Saldo anterior', tx.balanceBefore == null ? '—' : formatCurrency(tx.balanceBefore)],
    ['Saldo posterior', tx.balanceAfter == null ? '—' : formatCurrency(tx.balanceAfter)],
    ['Observação', tx.note || '—']
  ];
  fields.forEach(([label, value]) => {
    const line = document.createElement('div');
    const key = document.createElement('span');
    const text = document.createElement('strong');
    key.textContent = label;
    text.textContent = value;
    line.append(key, text);
    body.append(line);
  });
  document.getElementById('transaction-details-modal').classList.remove('hidden');
}
function closeTransactionDetails() { document.getElementById('transaction-details-modal').classList.add('hidden'); }
function exportStatementCsv() {
  const rows = getFilteredTransactions(state.currentTxFilter);
  const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const columns = ['id', 'description', 'category', 'type', 'amount', 'date', 'status', 'note', 'balanceBefore', 'balanceAfter'];
  const data = rows.map(tx => [
    tx.operationId || tx.id, tx.title, tx.category, tx.type, Number(tx.amount).toFixed(2),
    asDate(tx.date).toISOString(), tx.status, tx.note, tx.balanceBefore ?? '', tx.balanceAfter ?? ''
  ]);
  const csv = [columns, ...data].map(row => row.map(escape).join(';')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
  link.download = `nexus-extrato-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}
function renderMonthlySummary() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const inRange = (tx, start, end) => asDate(tx.date) >= start && asDate(tx.date) < end;
  const sums = (items, type) => items.filter(tx => tx.type === type).reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const current = state.transactions.filter(tx => inRange(tx, monthStart, nextMonthStart));
  const previous = state.transactions.filter(tx => inRange(tx, previousMonthStart, monthStart));
  const incoming = sums(current, 'in');
  const outgoing = sums(current, 'out');
  const previousNet = sums(previous, 'in') - sums(previous, 'out');
  const currentNet = incoming - outgoing;
  const hidden = state.hideBalance ? 'R$ ••••••' : null;
  document.getElementById('overview-period').textContent = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).toLocaleUpperCase('pt-BR');
  document.getElementById('monthly-in').textContent = hidden || formatCurrency(incoming);
  document.getElementById('monthly-out').textContent = hidden || formatCurrency(outgoing);
  document.getElementById('monthly-net').textContent = hidden || formatCurrency(currentNet);
  document.getElementById('monthly-net').classList.toggle('positive-result', currentNet >= 0);
  const comparison = previousNet === 0 ? 'Sem base de comparação no mês anterior.' :
    `${Math.abs(((currentNet - previousNet) / Math.abs(previousNet)) * 100).toFixed(1)}% ${currentNet >= previousNet ? 'acima' : 'abaixo'} do resultado anterior (demonstrativo).`;
  document.getElementById('monthly-comparison').textContent = comparison;
  const bars = document.getElementById('monthly-chart-bars');
  bars.replaceChildren();
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const bucketSums = Array.from({ length: 6 }, () => ({ in: 0, out: 0 }));
  current.forEach(tx => {
    const index = Math.min(5, Math.floor((asDate(tx.date).getDate() - 1) / (days / 6)));
    bucketSums[index][tx.type === 'in' ? 'in' : 'out'] += Number(tx.amount || 0);
  });
  const maximum = Math.max(1, ...bucketSums.flatMap(bucket => [bucket.in, bucket.out]));
  bucketSums.forEach(bucket => {
    const group = document.createElement('span');
    const incomeBar = document.createElement('i');
    const expenseBar = document.createElement('b');
    incomeBar.style.height = `${Math.max(3, (bucket.in / maximum) * 100)}%`;
    expenseBar.style.height = `${Math.max(3, (bucket.out / maximum) * 100)}%`;
    group.append(incomeBar, expenseBar);
    bars.append(group);
  });
}
function renderCardState() {
  const locked = Boolean(state.cardLocked);
  document.getElementById('virtual-card-ui').classList.toggle('locked', locked);
  const badge = document.getElementById('card-status-badge'); badge.textContent = locked ? 'Bloqueado' : 'Ativo'; badge.className = `status-pill ${locked ? 'blocked' : 'ok'}`;
  const btn = document.getElementById('card-lock-btn'); btn.className = `lock-action-btn ${locked ? 'unlocked-state' : ''}`; btn.innerHTML = locked ? '<i class="fa-solid fa-lock-open"></i><span>Desbloquear</span>' : '<i class="fa-solid fa-lock"></i><span>Bloquear</span>';
}
function openCardLockConfirm() { const willLock = !state.cardLocked; document.getElementById('card-confirm-title').textContent = willLock ? 'Bloquear cartão final 8842?' : 'Desbloquear cartão final 8842?'; document.getElementById('card-confirm-desc').textContent = 'Esta alteração só muda a aparência do cartão demonstrativo.'; const btn = document.getElementById('card-confirm-btn'); btn.className = willLock ? 'btn-danger' : 'btn-primary'; btn.textContent = willLock ? 'Sim, bloquear' : 'Sim, desbloquear'; document.getElementById('card-confirm-modal').classList.remove('hidden'); }
function closeCardLockConfirm() { document.getElementById('card-confirm-modal').classList.add('hidden'); }
async function confirmCardLockToggle() {
  const nextStatus = !state.cardLocked;
  try {
    if (firebaseUser && db) await setDoc(doc(db, 'accounts', firebaseUser.uid), { cardLocked: nextStatus, updatedAt: serverTimestamp() }, { merge: true });
    state.cardLocked = nextStatus;
    await addNotification('Cartão atualizado', `Cartão demonstrativo ${nextStatus ? 'bloqueado' : 'desbloqueado'}.`);
    saveState();
    renderCardState();
    closeCardLockConfirm();
    showToast(`Cartão demonstrativo ${nextStatus ? 'bloqueado' : 'desbloqueado'}.`);
  } catch (error) {
    console.error('Falha ao atualizar cartão demonstrativo:', error);
    showToast('Não foi possível atualizar o cartão.');
  }
}
async function addNotification(title, message) {
  const notification = { id: createId(), title, message, date: new Date().toISOString(), read: false };
  if (firebaseUser && db) await setDoc(doc(db, 'users', firebaseUser.uid, 'notifications', notification.id), notification);
  state.notifications = [notification, ...(state.notifications || [])];
  saveState();
  renderNotifications();
}
async function updateCardLimit(event) {
  const nextLimit = Number(event.target.value);
  if (!Number.isFinite(nextLimit) || nextLimit < 1000 || nextLimit > 25000) {
    loadDashboardData();
    showToast('O limite informado não é válido.');
    return;
  }
  const previous = state.cardLimit;
  try {
    if (firebaseUser && db) await setDoc(doc(db, 'accounts', firebaseUser.uid), { cardLimit: nextLimit, updatedAt: serverTimestamp() }, { merge: true });
    state.cardLimit = nextLimit;
    saveState();
    loadDashboardData();
    await addNotification('Limite atualizado', `Limite demonstrativo alterado de ${formatCurrency(previous)} para ${formatCurrency(nextLimit)}.`);
  } catch (error) {
    console.error('Falha ao atualizar limite demonstrativo:', error);
    state.cardLimit = previous;
    loadDashboardData();
    showToast('Não foi possível salvar o novo limite.');
  }
}
function renderPortfolio() { const el = document.getElementById('my-portfolio'); const total = state.portfolio.reduce((s, i) => s + i.total, 0); document.getElementById('invest-total').textContent = state.hideBalance ? 'R$ ••••••' : formatCurrency(total); el.innerHTML = state.portfolio.length ? state.portfolio.map(i => `<div class="transaction-item"><div class="tx-info"><strong>${i.name}</strong><span>${i.qty} cota(s)</span></div><div class="tx-amount in">${state.hideBalance ? '••••' : formatCurrency(i.total)}</div></div>`).join('') : '<p class="muted small">Nenhuma aplicação registrada neste protótipo.</p>'; }
function openInvestModal(id) { pendingInvestAsset = investAssets.find(a => a.id === id); if (!pendingInvestAsset) return; document.getElementById('invest-modal-title').textContent = pendingInvestAsset.name; document.getElementById('invest-modal-sub').textContent = `${pendingInvestAsset.sub} • Ref. ${formatCurrency(pendingInvestAsset.price)}`; document.getElementById('invest-amount-input').value = pendingInvestAsset.price.toFixed(2); updateInvestPreview(); document.getElementById('invest-modal').classList.remove('hidden'); }
function closeInvestModal() { pendingInvestAsset = null; document.getElementById('invest-modal').classList.add('hidden'); }
function setInvestAmount(v) { document.getElementById('invest-amount-input').value = Number(v).toFixed(2); updateInvestPreview(); }
function setInvestMax() { document.getElementById('invest-amount-input').value = Math.max(0, state.balance).toFixed(2); updateInvestPreview(); }
function updateInvestPreview() { const amt = parseFloat(document.getElementById('invest-amount-input').value) || 0; const qty = pendingInvestAsset ? amt / pendingInvestAsset.price : 0; document.getElementById('invest-modal-preview').textContent = `Estimativa: ${qty.toFixed(4)} cota(s) • Saldo demonstrativo: ${state.hideBalance ? 'R$ ••••••' : formatCurrency(state.balance)}`; }
function confirmInvestAmount() {
  const amount = Number(document.getElementById('invest-amount-input').value);
  if (!pendingInvestAsset || !isValidDemoAmount(amount)) return;
  const asset = pendingInvestAsset;
  reviewOperation({
    title: 'Revisar aplicação demonstrativa',
    description: `Aplicação simulada em ${asset.name}`,
    category: 'Investimentos',
    type: 'out',
    amount,
    note: 'Ativo e preço fictícios para demonstração.',
    investment: { id: asset.id, name: asset.name, qty: amount / asset.price }
  });
}

async function createGoal(event) {
  event.preventDefault();
  const name = document.getElementById('goal-name').value.trim();
  const target = Number(document.getElementById('goal-target').value);
  const deadline = document.getElementById('goal-deadline').value || '';
  if (name.length < 2 || name.length > 60 || !Number.isFinite(target) || target <= 0) {
    showToast('Informe um nome e uma meta válidos.');
    return;
  }
  const goal = { id: createId(), name, target: Math.round(target * 100) / 100, saved: 0, deadline, createdAt: new Date().toISOString() };
  try {
    if (firebaseUser && db) await setDoc(doc(db, 'users', firebaseUser.uid, 'goals', goal.id), goal);
    state.goals = [goal, ...state.goals];
    saveState();
    event.target.reset();
    renderGoals();
    showToast('Objetivo demonstrativo criado.');
  } catch (error) {
    console.error('Falha ao criar objetivo:', error);
    showToast('Não foi possível salvar o objetivo.');
  }
}
function renderGoals() {
  const list = document.getElementById('goal-list');
  if (!list) return;
  list.replaceChildren();
  if (!state.goals.length) {
    const empty = document.createElement('p');
    empty.className = 'muted small';
    empty.textContent = 'Você ainda não criou objetivos.';
    list.append(empty);
    return;
  }
  state.goals.forEach(goal => {
    const card = document.createElement('article');
    card.className = 'goal-item';
    const header = document.createElement('div');
    header.className = 'row-between';
    const title = document.createElement('strong');
    title.textContent = goal.name;
    const progress = document.createElement('span');
    progress.className = 'muted small';
    const percent = Math.min(100, Number(goal.target) ? (Number(goal.saved) / Number(goal.target)) * 100 : 0);
    progress.textContent = `${percent.toFixed(0)}%`;
    header.append(title, progress);
    const totals = document.createElement('div');
    totals.className = 'row-between goal-totals';
    const current = document.createElement('span');
    current.textContent = formatCurrency(goal.saved);
    const target = document.createElement('span');
    target.className = 'muted small';
    target.textContent = `Meta ${formatCurrency(goal.target)}`;
    totals.append(current, target);
    const track = document.createElement('div');
    track.className = 'limit-track';
    const fill = document.createElement('span');
    fill.style.width = `${percent}%`;
    track.append(fill);
    const controls = document.createElement('div');
    controls.className = 'goal-controls';
    const amount = document.createElement('input');
    amount.type = 'number';
    amount.min = '0.01';
    amount.step = '0.01';
    amount.placeholder = 'Valor (R$)';
    amount.setAttribute('aria-label', `Valor para ${goal.name}`);
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'invest-btn'; add.textContent = 'Guardar';
    add.addEventListener('click', () => changeGoalAmount(goal.id, Number(amount.value), 'deposit'));
    const withdraw = document.createElement('button');
    withdraw.type = 'button'; withdraw.className = 'invest-btn'; withdraw.textContent = 'Retirar';
    withdraw.addEventListener('click', () => changeGoalAmount(goal.id, Number(amount.value), 'withdraw'));
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn-danger goal-delete'; remove.textContent = 'Excluir';
    remove.addEventListener('click', () => deleteGoal(goal.id));
    controls.append(amount, add, withdraw, remove);
    card.append(header, totals, track, controls);
    if (goal.deadline) {
      const deadline = document.createElement('p');
      deadline.className = 'muted small';
      deadline.textContent = `Prazo: ${new Date(`${goal.deadline}T00:00:00`).toLocaleDateString('pt-BR')}`;
      card.append(deadline);
    }
    list.append(card);
  });
}
async function changeGoalAmount(id, amount, action) {
  const goal = state.goals.find(item => item.id === id);
  if (!goal || !isValidDemoAmount(amount, action === 'withdraw')) return;
  const delta = action === 'deposit' ? amount : -amount;
  if (Number(goal.saved) + delta < 0 || Number(goal.saved) + delta > Number(goal.target)) {
    showToast('O valor precisa ficar entre zero e o limite da meta.');
    return;
  }
  reviewOperation({
    title: action === 'deposit' ? 'Guardar na meta demonstrativa' : 'Retirar da meta demonstrativa',
    description: `${action === 'deposit' ? 'Guardar em' : 'Retirar de'} ${goal.name}`,
    category: 'Caixinhas',
    type: action === 'deposit' ? 'out' : 'in',
    amount,
    goalChange: { id, delta }
  });
}
async function deleteGoal(id) {
  const goal = state.goals.find(item => item.id === id);
  if (!goal || !confirm(`Excluir o objetivo demonstrativo "${goal.name}"?`)) return;
  try {
    if (firebaseUser && db) await deleteDoc(doc(db, 'users', firebaseUser.uid, 'goals', id));
    state.goals = state.goals.filter(item => item.id !== id);
    saveState();
    renderGoals();
    showToast('Objetivo excluído.');
  } catch (error) {
    console.error('Falha ao excluir objetivo:', error);
    showToast('Não foi possível excluir o objetivo.');
  }
}

function loadDashboardData() {
  const initials = getInitials(state.fullName || state.userName);
  document.querySelector('.topbar .avatar').textContent = initials;
  document.querySelector('.profile-avatar').textContent = initials;
  document.getElementById('user-name').textContent = state.userName;
  document.getElementById('profile-name').textContent = state.fullName || `${state.userName} Inácio`;
  document.getElementById('profile-email').textContent = state.userEmail;
  document.getElementById('profile-mode').textContent = firebaseUser ? 'Conta Firebase • dados demonstrativos' : 'Modo demonstração local';
  document.getElementById('balance-display').textContent = state.hideBalance ? 'R$ ••••••' : formatCurrency(state.balance);
  renderMonthlySummary();
  document.getElementById('card-limit-range').value = state.cardLimit;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const usedLimit = state.transactions
    .filter(tx => tx.category === 'Cartões' && tx.type === 'out' && asDate(tx.date) >= monthStart)
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const availableLimit = Math.max(0, state.cardLimit - usedLimit), hiddenAmount = 'R$ ••••••';
  document.getElementById('card-limit-label').textContent = state.hideBalance ? hiddenAmount : formatCurrency(state.cardLimit);
  document.getElementById('card-total-limit').textContent = state.hideBalance ? hiddenAmount : formatCurrency(state.cardLimit);
  document.getElementById('card-used-limit').textContent = state.hideBalance ? hiddenAmount : formatCurrency(usedLimit);
  document.getElementById('card-available-limit').textContent = state.hideBalance ? hiddenAmount : formatCurrency(availableLimit);
  document.getElementById('card-invoice-total').textContent = state.hideBalance ? hiddenAmount : formatCurrency(usedLimit);
  document.getElementById('card-limit-progress').style.width = `${state.cardLimit ? Math.min(100, (usedLimit / state.cardLimit) * 100) : 0}%`;
  document.getElementById('toggle-balance-btn').innerHTML = `<i class="fa-regular ${state.hideBalance ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
  renderCardState(); renderTransactions('home-transactions', 'all', 4); renderTransactions('statement-list', state.currentTxFilter); renderPortfolio(); renderNotifications(); renderGoals();
}

function completeLogin(toastMessage = 'Sessão aberta.') {
  triggerLoader(500);
  state.loggedIn = true;
  state.demoMode = !firebaseUser;
  saveState();
  syncScreens();
  loadDashboardData();
  showToast(toastMessage);
}
async function logoutDemo() {
  try {
    if (auth && firebaseUser) await signOut(auth);
    firebaseUser = null;
    state = { ...defaultState, loggedIn: false, demoMode: true };
    saveState();
    syncScreens();
  } catch (error) {
    console.error('Falha ao encerrar sessão:', error);
    showToast('Não foi possível encerrar a sessão. Tente novamente.');
  }
}
function openNotifications() { renderNotifications(); document.getElementById('notifications-modal').classList.remove('hidden'); }
function closeNotifications(event) { if (event && event.target !== event.currentTarget) return; document.getElementById('notifications-modal').classList.add('hidden'); }
function renderNotifications() {
  const list = document.getElementById('notification-list');
  if (!list) return;
  list.replaceChildren();
  const sorted = [...(state.notifications || [])].sort((a, b) => asDate(b.date) - asDate(a.date));
  const unread = sorted.filter(item => !item.read).length;
  const badge = document.getElementById('notification-count');
  badge.textContent = String(unread);
  badge.classList.toggle('hidden', unread === 0);
  document.getElementById('mark-notifications-read').classList.toggle('hidden', unread === 0);
  if (!sorted.length) {
    const empty = document.createElement('p');
    empty.className = 'muted small';
    empty.textContent = 'Nenhuma notificação demonstrativa.';
    list.append(empty);
    return;
  }
  sorted.forEach(item => {
    const article = document.createElement('article');
    article.className = `notification-item${item.read ? '' : ' unread'}`;
    const icon = document.createElement('span');
    icon.className = 'notification-icon';
    icon.innerHTML = '<i class="fa-solid fa-circle-info"></i>';
    const content = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.title || 'Aviso';
    const message = document.createElement('p');
    message.textContent = item.message || '';
    const date = document.createElement('small');
    date.textContent = formatDateTime(item.date);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'notification-delete icon-btn';
    remove.setAttribute('aria-label', 'Excluir notificação');
    remove.innerHTML = '<i class="fa-solid fa-trash"></i>';
    remove.addEventListener('click', () => deleteNotification(item.id));
    content.append(title, message, date);
    article.append(icon, content, remove);
    list.append(article);
  });
}
async function markNotificationsRead() {
  const unread = state.notifications.filter(item => !item.read);
  try {
    if (firebaseUser && db) {
      await Promise.all(unread.map(item => setDoc(doc(db, 'users', firebaseUser.uid, 'notifications', item.id), { ...item, read: true })));
    }
    state.notifications = state.notifications.map(item => ({ ...item, read: true }));
    saveState();
    renderNotifications();
    showToast('Notificações marcadas como lidas.');
  } catch (error) {
    console.error('Falha ao atualizar notificações:', error);
    showToast('Não foi possível atualizar as notificações.');
  }
}
async function deleteNotification(id) {
  try {
    if (firebaseUser && db) await deleteDoc(doc(db, 'users', firebaseUser.uid, 'notifications', id));
    state.notifications = state.notifications.filter(item => item.id !== id);
    saveState();
    renderNotifications();
  } catch (error) {
    console.error('Falha ao excluir notificação:', error);
    showToast('Não foi possível excluir a notificação.');
  }
}
async function resetPassword() {
  const email = document.getElementById('auth-email').value.trim();
  if (!hasFirebaseConfig || !auth) {
    showToast('Configure o Firebase Authentication para recuperar uma senha. A demonstração local não usa senha.');
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast('Digite seu e-mail para solicitar a recuperação.');
    document.getElementById('auth-email').focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showToast('Se a conta existir, o Firebase enviará instruções de recuperação.');
  } catch (error) {
    console.error('Falha ao solicitar redefinição de senha:', error);
    showToast(mapAuthError(error.code));
  }
}
async function copyDemoPixKey() { try { await navigator.clipboard.writeText(document.getElementById('demo-pix-key').textContent); showToast('Chave fictícia copiada.'); } catch { showToast('Selecione a chave fictícia manualmente.'); } }

document.querySelectorAll('.auth-tab').forEach(btn => btn.addEventListener('click', () => setAuthMode(btn.dataset.authMode)));
document.getElementById('toggle-auth-password').addEventListener('click', () => { const input = document.getElementById('auth-password'); input.type = input.type === 'password' ? 'text' : 'password'; });
document.getElementById('forgot-password-btn').addEventListener('click', resetPassword);
document.getElementById('demo-enter-btn').addEventListener('click', () => {
  firebaseUser = null;
  const savedDemo = loadState();
  state = { ...savedDemo, loggedIn: true, demoMode: true };
  completeLogin('Modo demonstração local aberto.');
});

document.getElementById('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const fullName = document.getElementById('auth-name').value.trim();
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const confirm = document.getElementById('auth-password-confirm').value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) { showToast('Informe um e-mail válido e uma senha de pelo menos 6 caracteres.'); return; }
  if (authMode === 'signup' && (fullName.length < 2 || password !== confirm)) { showToast('Informe seu nome e confirme a senha corretamente.'); return; }

  if (!hasFirebaseConfig || !auth || !db) {
    showToast('Firebase não configurado. Use o botão de demonstração local; sua senha não foi salva.');
    return;
  }

  try {
    if (authMode === 'signup') {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      firebaseUser = cred.user;
      const uid = cred.user.uid, cleanName = fullName || email.split('@')[0];
      await setDoc(doc(db, 'users', uid), { fullName: cleanName, email, createdAt: serverTimestamp() });
      await setDoc(doc(db, 'accounts', uid), { balance: defaultState.balance, cardLimit: defaultState.cardLimit, status: 'simulador', createdAt: serverTimestamp() });
      state.fullName = cleanName; state.userName = cleanName.split(' ')[0]; state.userEmail = email;
      completeLogin('Conta criada no Firebase!');
    } else {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      firebaseUser = cred.user;
      await syncUserFirestore(cred.user);
      completeLogin('Login realizado!');
    }
  } catch (err) { showToast(mapAuthError(err.code)); }
});

if (auth) {
  onAuthStateChanged(auth, async user => {
    if (!user) {
      if (firebaseUser) {
        firebaseUser = null;
        state = { ...loadState(), loggedIn: false, demoMode: true };
        syncScreens();
      }
      return;
    }
    firebaseUser = user;
    try {
      await syncUserFirestore(user);
      state.loggedIn = true;
      state.demoMode = false;
      syncScreens();
      loadDashboardData();
      renderNotifications();
      renderGoals();
    } catch (error) {
      console.error('Falha ao sincronizar dados do Firebase:', error);
      showToast('Não foi possível carregar os dados da conta Firebase.');
    }
  });
}

document.getElementById('logout-btn').addEventListener('click', logoutDemo);
document.getElementById('toggle-balance-btn').addEventListener('click', () => { state.hideBalance = !state.hideBalance; saveState(); loadDashboardData(); });
document.getElementById('invest-amount-input').addEventListener('input', updateInvestPreview);
document.getElementById('pix-form').addEventListener('submit', submitPixForm);
const pixAmountInput = document.getElementById('pix-amount');
pixAmountInput.addEventListener('input', event => {
  const input = event.target;
  const digitPosition = input.value.slice(0, input.selectionStart).replace(/\D/g, '').length;
  const digits = input.value.replace(/\D/g, '').slice(0, 15);
  updatePixAmount(input, Number(digits), Math.min(digitPosition, digits.length));
});
document.querySelectorAll('[data-pix-amount-step]').forEach(button => {
  button.addEventListener('click', () => {
    const currentCents = Number.isFinite(parsePixAmount(pixAmountInput.value)) ? Math.round(parsePixAmount(pixAmountInput.value) * 100) : 0;
    updatePixAmount(pixAmountInput, currentCents + Number(button.dataset.pixAmountStep));
    pixAmountInput.focus();
  });
});
document.getElementById('card-limit-range').addEventListener('change', updateCardLimit);
document.getElementById('goal-form').addEventListener('submit', createGoal);
document.getElementById('mark-notifications-read').addEventListener('click', markNotificationsRead);
document.getElementById('export-csv-btn').addEventListener('click', exportStatementCsv);
document.getElementById('export-print-btn').addEventListener('click', () => window.print());
document.getElementById('statement-search').addEventListener('input', event => { transactionSearch = event.target.value; statementPage = 1; renderTransactions('statement-list', state.currentTxFilter); });
['statement-category', 'statement-sort', 'statement-from', 'statement-to'].forEach(id => {
  document.getElementById(id).addEventListener('change', () => { statementPage = 1; renderTransactions('statement-list', state.currentTxFilter); });
});
document.getElementById('statement-from').addEventListener('change', event => {
  const to = document.getElementById('statement-to').value;
  if (to && event.target.value > to) { event.target.value = ''; showToast('A data inicial deve vir antes da data final.'); }
});
document.getElementById('statement-to').addEventListener('change', event => {
  const from = document.getElementById('statement-from').value;
  if (from && event.target.value < from) { event.target.value = ''; showToast('A data final deve vir depois da data inicial.'); }
});
document.getElementById('statement-more-btn').addEventListener('click', () => { statementPage += 1; renderTransactions('statement-list', state.currentTxFilter); });
document.getElementById('statement-list').addEventListener('click', event => {
  const button = event.target.closest('[data-transaction-id]');
  if (button) openTransactionDetails(button.dataset.transactionId);
});
document.querySelectorAll('.tx-filter').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tx-filter').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  state.currentTxFilter = b.dataset.type;
  statementPage = 1;
  saveState();
  renderTransactions('statement-list', state.currentTxFilter);
}));
document.querySelectorAll('.invest-filter').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('.invest-filter').forEach(x => x.classList.remove('active')); b.classList.add('active'); state.currentInvestFilter = b.dataset.cat; saveState(); renderInvestCatalog(); }));

function syncScreens() { document.getElementById('login-screen').classList.toggle('active', !state.loggedIn); document.getElementById('app-screen').classList.toggle('active', state.loggedIn); }

Object.assign(window, {
  switchTab, openNotifications, closeNotifications, markNotificationsRead, setPixMode, payQrCode, payBoleto,
  copyDemoPixKey, setInvestPeriod, openInvestSheet, closeInvestSheet, pickCategoryFromSheet, openInvestModal,
  closeInvestModal, setInvestAmount, setInvestMax, confirmInvestAmount, openCardLockConfirm, closeCardLockConfirm,
  confirmCardLockToggle, selectService, renderServiceSimulation, executeServiceAction, logoutDemo, showToast,
  closeOperationReview, confirmReviewedOperation, closeReceipt, closeTransactionDetails, resetPassword
});

function hideLoaderNow() {
  const el = document.getElementById('loading-overlay');
  if (!el) return;
  el.classList.add('fade-out');
  setTimeout(() => el.classList.add('hidden'), 320);
}

setTimeout(hideLoaderNow, 2500);

const loginVideo = document.getElementById('login-bg-video');
if (loginVideo) {
  loginVideo.muted = true;
  loginVideo.defaultMuted = true;
  loginVideo.volume = 0;
  loginVideo.play().catch(() => {});
}

try {
  syncScreens();
  loadDashboardData();
  renderInvestCatalog();
  renderPortfolioChart();
  selectService(state.activeService);
  triggerLoader(1100);
} catch (err) {
  console.error('Erro na inicialização:', err);
  hideLoaderNow();
  syncScreens();
}