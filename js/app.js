/* ============================================
   MALILINK - Application Core
   AUTO-LUBUMBASHI
   ============================================ */

'use strict';

// ===== CONFIGURATION =====
const APP_CONFIG = {
  name: 'MALILINK',
  company: 'AUTO-LUBUMBASHI',
  version: '1.0.0',
  currency: 'USD',
  currencySymbol: '$',
  locale: 'fr-CD',
  dateFormat: 'DD/MM/YYYY',
  theme: 'light',
  itemsPerPage: 10,
  dbName: 'malilink_db',
  dbVersion: 1
};

// ===== DATABASE (IndexedDB) =====
const DB = {
  instance: null,

  async init() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(APP_CONFIG.dbName, APP_CONFIG.dbVersion);

      req.onupgradeneeded = (e) => {
        const db = e.target.result;

        // Stores
        const stores = [
          { name: 'biens', keyPath: 'id', autoIncrement: true },
          { name: 'clients', keyPath: 'id', autoIncrement: true },
          { name: 'contrats', keyPath: 'id', autoIncrement: true },
          { name: 'paiements', keyPath: 'id', autoIncrement: true },
          { name: 'visites', keyPath: 'id', autoIncrement: true },
          { name: 'agents', keyPath: 'id', autoIncrement: true },
          { name: 'documents', keyPath: 'id', autoIncrement: true },
          { name: 'notifications', keyPath: 'id', autoIncrement: true },
          { name: 'users', keyPath: 'id', autoIncrement: true },
          { name: 'settings', keyPath: 'key' }
        ];

        stores.forEach(s => {
          if (!db.objectStoreNames.contains(s.name)) {
            const store = db.createObjectStore(s.name, {
              keyPath: s.keyPath,
              autoIncrement: s.autoIncrement
            });

            // Create indexes
            if (s.name === 'biens') {
              store.createIndex('statut', 'statut', { unique: false });
              store.createIndex('categorie', 'categorie', { unique: false });
              store.createIndex('reference', 'reference', { unique: false });
            }
            if (s.name === 'clients') {
              store.createIndex('email', 'email', { unique: false });
              store.createIndex('telephone', 'telephone', { unique: false });
            }
            if (s.name === 'contrats') {
              store.createIndex('statut', 'statut', { unique: false });
              store.createIndex('type', 'type', { unique: false });
            }
            if (s.name === 'paiements') {
              store.createIndex('contratId', 'contratId', { unique: false });
              store.createIndex('statut', 'statut', { unique: false });
            }
            if (s.name === 'visites') {
              store.createIndex('date', 'date', { unique: false });
            }
          }
        });
      };

      req.onsuccess = (e) => {
        DB.instance = e.target.result;
        resolve(DB.instance);
      };

      req.onerror = (e) => reject(e.target.error);
    });
  },

  async getAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async get(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async add(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.add({ ...data, createdAt: new Date().toISOString() });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async update(storeName, data) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put({ ...data, updatedAt: new Date().toISOString() });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async delete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  async clear(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  },

  async getByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index(indexName);
      const req = index.getAll(value);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async count(storeName) {
    return new Promise((resolve, reject) => {
      const tx = DB.instance.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
};

// ===== LOCAL STORAGE WRAPPER =====
const LS = {
  set(key, value) {
    try {
      localStorage.setItem(`malilink_${key}`, JSON.stringify(value));
    } catch(e) { console.error('LS.set error:', e); }
  },
  get(key, defaultValue = null) {
    try {
      const val = localStorage.getItem(`malilink_${key}`);
      return val ? JSON.parse(val) : defaultValue;
    } catch(e) { return defaultValue; }
  },
  remove(key) {
    localStorage.removeItem(`malilink_${key}`);
  },
  clear() {
    Object.keys(localStorage)
      .filter(k => k.startsWith('malilink_'))
      .forEach(k => localStorage.removeItem(k));
  }
};

// ===== UTILITIES =====
const Utils = {
  // Format currency
  formatCurrency(amount, currency = APP_CONFIG.currencySymbol) {
    if (!amount && amount !== 0) return '—';
    return new Intl.NumberFormat('fr-FR').format(amount) + ' ' + currency;
  },

  // Format date
  formatDate(dateStr, format = 'short') {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d)) return dateStr;
    if (format === 'short') {
      return d.toLocaleDateString('fr-FR');
    } else if (format === 'long') {
      return d.toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    } else if (format === 'datetime') {
      return d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('fr-FR');
  },

  // Format relative time
  formatRelative(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now - d;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return "À l'instant";
    if (mins < 60) return `Il y a ${mins} min`;
    if (hours < 24) return `Il y a ${hours}h`;
    if (days < 7) return `Il y a ${days}j`;
    return this.formatDate(dateStr);
  },

  // Generate ID
  generateId(prefix = '') {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substr(2, 4).toUpperCase();
    return prefix ? `${prefix}-${ts}${rand}` : `${ts}${rand}`;
  },

  // Generate reference
  generateRef(prefix = 'BN') {
    const year = new Date().getFullYear();
    const num = String(Math.floor(Math.random() * 9000) + 1000);
    return `${prefix}-${year}-${num}`;
  },

  // Debounce
  debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

  // Throttle
  throttle(fn, limit = 100) {
    let lastCall = 0;
    return (...args) => {
      const now = Date.now();
      if (now - lastCall >= limit) {
        lastCall = now;
        fn(...args);
      }
    };
  },

  // Sanitize HTML
  sanitize(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },

  // Truncate text
  truncate(str, len = 40) {
    if (!str) return '';
    return str.length > len ? str.substring(0, len) + '...' : str;
  },

  // Get initials
  getInitials(name) {
    if (!name) return '?';
    return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
  },

  // Search filter
  matchSearch(item, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    return Object.values(item).some(v =>
      v && String(v).toLowerCase().includes(q)
    );
  },

  // Format file size
  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  },

  // Capitalize
  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  },

  // Sort array
  sortBy(arr, key, direction = 'asc') {
    return [...arr].sort((a, b) => {
      const va = a[key], vb = b[key];
      if (va < vb) return direction === 'asc' ? -1 : 1;
      if (va > vb) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  },

  // Group by
  groupBy(arr, key) {
    return arr.reduce((acc, item) => {
      const group = item[key] || 'Autre';
      if (!acc[group]) acc[group] = [];
      acc[group].push(item);
      return acc;
    }, {});
  },

  // Download file
  downloadFile(content, filename, type = 'text/plain') {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },

  // Deep clone
  clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  // Number animation
  animateNumber(el, target, duration = 1000) {
    const start = 0;
    const startTime = performance.now();
    const isFloat = target % 1 !== 0;

    const update = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = start + (target - start) * eased;
      el.textContent = isFloat ? value.toFixed(1) : Math.floor(value).toLocaleString('fr-FR');
      if (progress < 1) requestAnimationFrame(update);
    };

    requestAnimationFrame(update);
  },

  // Color for category
  getCategoryColor(cat) {
    const colors = {
      'Immeuble': '#2563a8',
      'Maison': '#22c55e',
      'Appartement': '#f59e0b',
      'Parcelle': '#8b5cf6',
      'Terrain': '#06b6d4',
      'Bureau': '#ec4899',
      'Magasin': '#f97316',
      'Véhicule': '#ef4444',
      'Machine': '#64748b',
      'Entrepôt': '#84cc16'
    };
    return colors[cat] || '#64748b';
  }
};

// ===== TOAST NOTIFICATIONS =====
const Toast = {
  container: null,

  init() {
    if (!document.querySelector('.toast-container')) {
      this.container = document.createElement('div');
      this.container.className = 'toast-container';
      document.body.appendChild(this.container);
    } else {
      this.container = document.querySelector('.toast-container');
    }
  },

  show(title, message, type = 'info', duration = 4000) {
    if (!this.container) this.init();

    const icons = {
      success: 'fa-check-circle',
      danger: 'fa-times-circle',
      warning: 'fa-exclamation-triangle',
      info: 'fa-info-circle'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon"><i class="fas ${icons[type] || icons.info}"></i></div>
      <div class="toast-content">
        <div class="toast-title">${Utils.sanitize(title)}</div>
        <div class="toast-message">${Utils.sanitize(message)}</div>
      </div>
      <button class="toast-close" onclick="Toast.dismiss(this.parentElement)">
        <i class="fas fa-times"></i>
      </button>
      <div class="toast-progress"></div>
    `;

    this.container.appendChild(toast);

    if (duration > 0) {
      setTimeout(() => this.dismiss(toast), duration);
    }

    return toast;
  },

  dismiss(toast) {
    if (!toast || !toast.parentElement) return;
    toast.classList.add('closing');
    setTimeout(() => toast.remove(), 300);
  },

  success(title, message, duration) { return this.show(title, message, 'success', duration); },
  error(title, message, duration) { return this.show(title, message, 'danger', duration); },
  warning(title, message, duration) { return this.show(title, message, 'warning', duration); },
  info(title, message, duration) { return this.show(title, message, 'info', duration); }
};

// ===== MODAL MANAGER =====
const Modal = {
  open(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) {
      overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  },

  close(modalId) {
    const overlay = document.getElementById(modalId);
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  closeAll() {
    document.querySelectorAll('.modal-overlay.active').forEach(m => {
      m.classList.remove('active');
    });
    document.body.style.overflow = '';
  },

  confirm(title, message, onConfirm, type = 'danger') {
    const id = 'confirm-modal-' + Date.now();
    const modal = document.createElement('div');
    modal.id = id;
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal modal-sm animate-scale">
        <div class="modal-header">
          <div class="modal-title">
            <i class="fas fa-${type === 'danger' ? 'exclamation-triangle' : 'question-circle'}" 
               style="color: var(--${type === 'danger' ? 'danger' : 'warning'})"></i>
            ${Utils.sanitize(title)}
          </div>
          <button class="modal-close" onclick="Modal.close('${id}')"><i class="fas fa-times"></i></button>
        </div>
        <div class="modal-body">
          <p style="font-size:14px;color:var(--gray-600)">${Utils.sanitize(message)}</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-outline" onclick="Modal.close('${id}')">Annuler</button>
          <button class="btn btn-${type}" id="${id}-confirm">
            <i class="fas fa-check"></i> Confirmer
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    this.open(id);

    document.getElementById(`${id}-confirm`).addEventListener('click', () => {
      this.close(id);
      setTimeout(() => modal.remove(), 400);
      onConfirm();
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.close(id);
        setTimeout(() => modal.remove(), 400);
      }
    });
  }
};

// ===== SIDEBAR MANAGER =====
const Sidebar = {
  init() {
    const sidebar = document.querySelector('.sidebar');
    const mainWrapper = document.querySelector('.main-wrapper');
    const toggleBtn = document.querySelector('.topbar-toggle');
    const collapsed = LS.get('sidebar_collapsed', false);

    if (collapsed && sidebar) {
      sidebar.classList.add('collapsed');
      mainWrapper?.classList.add('expanded');
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggle());
    }

    // Mobile overlay
    const overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    overlay.addEventListener('click', () => this.closeMobile());
    document.body.appendChild(overlay);

    // Active nav item
    this.setActiveNav();

    // Close modals on overlay click
    document.querySelectorAll('.modal-overlay').forEach(m => {
      m.addEventListener('click', (e) => {
        if (e.target === m) Modal.closeAll();
      });
    });
  },

  toggle() {
    const sidebar = document.querySelector('.sidebar');
    const mainWrapper = document.querySelector('.main-wrapper');

    if (window.innerWidth <= 767) {
      this.toggleMobile();
      return;
    }

    sidebar?.classList.toggle('collapsed');
    mainWrapper?.classList.toggle('expanded');
    LS.set('sidebar_collapsed', sidebar?.classList.contains('collapsed'));
  },

  toggleMobile() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');
    sidebar?.classList.toggle('mobile-open');
    overlay?.classList.toggle('active');
  },

  closeMobile() {
    document.querySelector('.sidebar')?.classList.remove('mobile-open');
    document.querySelector('.sidebar-overlay')?.classList.remove('active');
  },

  setActiveNav() {
    const current = window.location.pathname.split('/').pop() || 'dashboard.html';
    document.querySelectorAll('.nav-item').forEach(item => {
      const href = item.getAttribute('href') || '';
      if (href.includes(current) || (current === 'dashboard.html' && href.includes('dashboard'))) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  }
};

// ===== SEARCH =====
const Search = {
  init() {
    const searchInput = document.querySelector('.topbar-search input');
    if (searchInput) {
      const doSearch = Utils.debounce((query) => this.globalSearch(query), 300);
      searchInput.addEventListener('input', (e) => doSearch(e.target.value));
    }
  },

  async globalSearch(query) {
    if (!query || query.length < 2) return;
    // Implement global search across stores
    const stores = ['biens', 'clients', 'contrats'];
    const results = [];

    for (const store of stores) {
      try {
        const items = await DB.getAll(store);
        const matches = items.filter(item => Utils.matchSearch(item, query));
        results.push(...matches.slice(0, 3).map(item => ({ ...item, _store: store })));
      } catch (e) { /* ignore */ }
    }

    return results;
  }
};

// ===== SEED DATA =====
const SeedData = {
  async seedIfEmpty() {
    try {
      const biensCount = await DB.count('biens');
      if (biensCount === 0) {
        await this.seedBiens();
        await this.seedClients();
        await this.seedAgents();
        await this.seedContrats();
        await this.seedVisites();
        await this.seedPaiements();
        await this.seedNotifications();
        console.log('✅ Données de démonstration chargées');
      }
    } catch(e) {
      console.error('Seed error:', e);
    }
  },

  async seedBiens() {
    const biens = [
      { reference: 'BN-2024-0001', categorie: 'Appartement', type: 'Location', titre: 'Appartement Moderne Lubumbashi Centre', localisation: 'Centre-Ville, Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Bel appartement de 3 chambres au cœur de Lubumbashi, vue panoramique sur la ville.', prix: 850, surface: 120, chambres: 3, sallesDeBain: 2, statut: 'Disponible', dateAjout: '2024-01-15', photos: [], agentId: 1 },
      { reference: 'BN-2024-0002', categorie: 'Maison', type: 'Vente', titre: 'Villa de Luxe Quartier Golf', localisation: 'Golf, Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Magnifique villa avec piscine, jardin et garage double dans le quartier résidentiel Golf.', prix: 180000, surface: 350, chambres: 5, sallesDeBain: 4, statut: 'Disponible', dateAjout: '2024-01-20', photos: [], agentId: 1 },
      { reference: 'BN-2024-0003', categorie: 'Bureau', type: 'Location', titre: 'Bureau Professionnel Quartier Industriel', localisation: 'Zone Industrielle, Lubumbashi', commune: 'Kamalondo', ville: 'Lubumbashi', description: 'Espace bureau clé en main, idéal pour PME et grandes entreprises.', prix: 1200, surface: 200, chambres: 0, sallesDeBain: 2, statut: 'Loué', dateAjout: '2024-02-01', photos: [], agentId: 2 },
      { reference: 'BN-2024-0004', categorie: 'Parcelle', type: 'Vente', titre: 'Terrain à Bâtir Annexe', localisation: 'Annexe, Lubumbashi', commune: 'Annexe', ville: 'Lubumbashi', description: 'Terrain viabilisé, idéal pour construction résidentielle ou commerciale.', prix: 25000, surface: 600, chambres: 0, sallesDeBain: 0, statut: 'Disponible', dateAjout: '2024-02-10', photos: [], agentId: 1 },
      { reference: 'BN-2024-0005', categorie: 'Immeuble', type: 'Vente', titre: 'Immeuble Commercial 6 Étages', localisation: 'Avenue Kasaï, Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Immeuble de rapport avec 12 appartements et 4 locaux commerciaux au rez-de-chaussée.', prix: 850000, surface: 1200, chambres: 24, sallesDeBain: 16, statut: 'Disponible', dateAjout: '2024-02-15', photos: [], agentId: 2 },
      { reference: 'BN-2024-0006', categorie: 'Magasin', type: 'Location', titre: 'Local Commercial Centre Commercial', localisation: 'Centre Commercial, Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Local commercial en excellent état, grande vitrine sur rue principale.', prix: 650, surface: 80, chambres: 0, sallesDeBain: 1, statut: 'Disponible', dateAjout: '2024-02-20', photos: [], agentId: 3 },
      { reference: 'VH-2024-0001', categorie: 'Véhicule', type: 'Vente', titre: 'Toyota Land Cruiser 2020', localisation: 'Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Land Cruiser V8, faible kilométrage, état exceptionnel, toutes options.', prix: 65000, surface: 0, chambres: 0, sallesDeBain: 0, statut: 'Disponible', dateAjout: '2024-03-01', photos: [], agentId: 1, marque: 'Toyota', modele: 'Land Cruiser', annee: 2020, kilometrage: 45000 },
      { reference: 'VH-2024-0002', categorie: 'Véhicule', type: 'Location', titre: 'Mercedes Benz C200 2021', localisation: 'Lubumbashi', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Mercedes Classe C, parfaite pour déplacements professionnels.', prix: 250, surface: 0, chambres: 0, sallesDeBain: 0, statut: 'Loué', dateAjout: '2024-03-05', photos: [], agentId: 2, marque: 'Mercedes', modele: 'C200', annee: 2021, kilometrage: 28000 },
      { reference: 'BN-2024-0007', categorie: 'Appartement', type: 'Location', titre: 'Studio Meublé Centre', localisation: 'Centre-Ville', commune: 'Lubumbashi', ville: 'Lubumbashi', description: 'Studio entièrement meublé et équipé, idéal pour expatriés.', prix: 450, surface: 45, chambres: 1, sallesDeBain: 1, statut: 'Vendu', dateAjout: '2024-03-10', photos: [], agentId: 3 },
      { reference: 'BN-2024-0008', categorie: 'Entrepôt', type: 'Location', titre: 'Entrepôt Zone Industrielle', localisation: 'Zone Industrielle', commune: 'Kamalondo', ville: 'Lubumbashi', description: 'Entrepôt de grande capacité avec quai de chargement et gardiennage 24h.', prix: 2500, surface: 800, chambres: 0, sallesDeBain: 2, statut: 'Disponible', dateAjout: '2024-03-15', photos: [], agentId: 2 }
    ];

    for (const bien of biens) {
      await DB.add('biens', bien);
    }
  },

  async seedClients() {
    const clients = [
      { nom: 'KABILA', postnom: 'WA KABILA', prenom: 'Jean-Pierre', telephone: '+243 812 345 678', email: 'jp.kabila@email.com', adresse: 'Avenue des Fleurs, Lubumbashi', profession: 'Directeur Général', piece_identite: 'CIN 0012345678', type: 'Acheteur', statut: 'Actif', dateCreation: '2024-01-10' },
      { nom: 'MUKADI', postnom: 'WA MFUMU', prenom: 'Marie', telephone: '+243 891 234 567', email: 'marie.mukadi@email.com', adresse: 'Quartier Golf, Lubumbashi', profession: 'Médecin', piece_identite: 'PASS CD123456', type: 'Locataire', statut: 'Actif', dateCreation: '2024-01-15' },
      { nom: 'TSHISEKEDI', postnom: 'MULUMBA', prenom: 'André', telephone: '+243 823 456 789', email: 'a.tshisekedi@email.com', adresse: 'Zone Industrielle, Lubumbashi', profession: 'Ingénieur', piece_identite: 'CIN 9876543210', type: 'Investisseur', statut: 'Actif', dateCreation: '2024-02-01' },
      { nom: 'MWAMBA', postnom: 'KASONGO', prenom: 'Chantal', telephone: '+243 856 789 012', email: 'c.mwamba@email.com', adresse: 'Annexe, Lubumbashi', profession: 'Commerçante', piece_identite: 'CIN 5432109876', type: 'Acheteur', statut: 'Actif', dateCreation: '2024-02-10' },
      { nom: 'BANZA', postnom: 'ILUNGA', prenom: 'Paul', telephone: '+243 878 901 234', email: 'p.banza@email.com', adresse: 'Centre-Ville, Lubumbashi', profession: 'Avocat', piece_identite: 'CIN 1122334455', type: 'Locataire', statut: 'Actif', dateCreation: '2024-02-20' },
      { nom: 'MULONGO', postnom: 'KIKUNI', prenom: 'Sophie', telephone: '+243 845 678 901', email: 's.mulongo@email.com', adresse: 'Kamalondo, Lubumbashi', profession: 'Enseignante', piece_identite: 'CIN 6677889900', type: 'Locataire', statut: 'Inactif', dateCreation: '2024-03-01' }
    ];

    for (const client of clients) {
      await DB.add('clients', client);
    }
  },

  async seedAgents() {
    const agents = [
      { nom: 'NGOY', prenom: 'Richard', telephone: '+243 815 000 001', email: 'r.ngoy@malilink.cd', poste: 'Agent Senior', commission: 3, ventes: 12, locations: 8, statut: 'Actif', dateEmbauche: '2023-01-01' },
      { nom: 'KASUMBA', prenom: 'Élise', telephone: '+243 815 000 002', email: 'e.kasumba@malilink.cd', poste: 'Agent Commercial', commission: 2.5, ventes: 7, locations: 15, statut: 'Actif', dateEmbauche: '2023-06-01' },
      { nom: 'MUTEBA', prenom: 'Christian', telephone: '+243 815 000 003', email: 'c.muteba@malilink.cd', poste: 'Agent Junior', commission: 2, ventes: 3, locations: 5, statut: 'Actif', dateEmbauche: '2024-01-15' }
    ];

    for (const agent of agents) {
      await DB.add('agents', agent);
    }
  },

  async seedContrats() {
    const contrats = [
      { numero: 'CONT-2024-001', type: 'Location', bienId: 1, clientId: 2, agentId: 1, dateDebut: '2024-02-01', dateFin: '2025-01-31', montant: 850, periodicite: 'Mensuel', statut: 'Actif', caution: 1700, clausesSpeciales: 'Renouvellement automatique si non résiliation 3 mois avant.' },
      { numero: 'CONT-2024-002', type: 'Vente', bienId: 2, clientId: 1, agentId: 1, dateDebut: '2024-02-15', dateFin: '2024-03-15', montant: 180000, periodicite: 'Unique', statut: 'Actif', caution: 0, clausesSpeciales: 'Paiement en 3 tranches.' },
      { numero: 'CONT-2024-003', type: 'Location', bienId: 3, clientId: 3, agentId: 2, dateDebut: '2024-03-01', dateFin: '2025-02-28', montant: 1200, periodicite: 'Mensuel', statut: 'Actif', caution: 2400, clausesSpeciales: '' },
      { numero: 'CONT-2024-004', type: 'Vente', bienId: 9, clientId: 4, agentId: 3, dateDebut: '2024-03-10', dateFin: '2024-03-10', montant: 450, periodicite: 'Unique', statut: 'Terminé', caution: 0, clausesSpeciales: '' }
    ];

    for (const contrat of contrats) {
      await DB.add('contrats', contrat);
    }
  },

  async seedVisites() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);

    const visites = [
      { bienId: 2, clientId: 1, agentId: 1, date: tomorrow.toISOString().split('T')[0], heure: '10:00', statut: 'Planifiée', notes: 'Client très intéressé, présenter tous les documents.' },
      { bienId: 4, clientId: 4, agentId: 2, date: tomorrow.toISOString().split('T')[0], heure: '14:00', statut: 'Planifiée', notes: '' },
      { bienId: 1, clientId: 5, agentId: 3, date: nextWeek.toISOString().split('T')[0], heure: '09:00', statut: 'Planifiée', notes: 'Premier contact, à confirmer.' },
      { bienId: 5, clientId: 3, agentId: 1, date: today.toISOString().split('T')[0], heure: '11:00', statut: 'Effectuée', notes: 'Visite effectuée. Client intéressé mais souhaite réfléchir.' }
    ];

    for (const visite of visites) {
      await DB.add('visites', visite);
    }
  },

  async seedPaiements() {
    const paiements = [
      { contratId: 1, clientId: 2, montant: 850, type: 'Loyer', mode: 'Mobile Money', statut: 'Payé', date: '2024-02-01', reference: 'PAY-2024-001', notes: '' },
      { contratId: 1, clientId: 2, montant: 850, type: 'Loyer', mode: 'Mobile Money', statut: 'Payé', date: '2024-03-01', reference: 'PAY-2024-002', notes: '' },
      { contratId: 2, clientId: 1, montant: 60000, type: 'Acompte', mode: 'Banque', statut: 'Payé', date: '2024-02-15', reference: 'PAY-2024-003', notes: 'Première tranche' },
      { contratId: 3, clientId: 3, montant: 2400, type: 'Caution', mode: 'Cash', statut: 'Payé', date: '2024-03-01', reference: 'PAY-2024-004', notes: 'Caution + 1er mois' },
      { contratId: 1, clientId: 2, montant: 850, type: 'Loyer', mode: 'Mobile Money', statut: 'En attente', date: '2024-04-01', reference: 'PAY-2024-005', notes: '' }
    ];

    for (const paiement of paiements) {
      await DB.add('paiements', paiement);
    }
  },

  async seedNotifications() {
    const notifs = [
      { titre: 'Nouveau contrat', message: 'Contrat CONT-2024-003 signé avec André Tshisekedi', type: 'success', lu: false, date: new Date().toISOString() },
      { titre: 'Paiement reçu', message: 'Paiement de 850 USD reçu - PAY-2024-002', type: 'info', lu: false, date: new Date(Date.now() - 3600000).toISOString() },
      { titre: 'Visite planifiée', message: 'Visite programmée demain à 10h00 - Villa Golf', type: 'warning', lu: true, date: new Date(Date.now() - 7200000).toISOString() },
      { titre: 'Contrat expirant', message: 'Le contrat CONT-2024-001 expire dans 30 jours', type: 'warning', lu: false, date: new Date(Date.now() - 86400000).toISOString() },
      { titre: 'Nouveau client', message: 'Nouveau client enregistré: Sophie Mulongo', type: 'info', lu: true, date: new Date(Date.now() - 172800000).toISOString() }
    ];

    for (const notif of notifs) {
      await DB.add('notifications', notif);
    }
  }
};

// ===== PERMISSIONS =====
const Permissions = {
  roles: {
    'Administrateur': ['*'],
    'Directeur': ['read', 'export', 'rapports'],
    'Gestionnaire Immobilier': ['biens', 'contrats', 'clients', 'visites'],
    'Agent Commercial': ['biens.read', 'clients', 'visites'],
    'Comptable': ['paiements', 'rapports', 'export'],
    'Visiteur': ['read']
  },

  can(action, role) {
    const perms = this.roles[role] || [];
    return perms.includes('*') || perms.includes(action) || perms.some(p => action.startsWith(p.split('.')[0]));
  },

  check(action) {
    const user = Auth.getCurrentUser();
    if (!user) return false;
    return this.can(action, user.role);
  }
};

// ===== GLOBAL APP INIT =====
const App = {
  async init() {
    // Show loader
    this.showLoader();

    try {
      // Init IndexedDB
      await DB.init();

      // Seed demo data
      await SeedData.seedIfEmpty();

      // Init Toast
      Toast.init();

      // Init Sidebar
      Sidebar.init();

      // Init Search
      Search.init();

      // Update notification count
      await this.updateNotifCount();

      // Trigger page-specific init
      this.hideLoader();

      // Animate stats if on dashboard
      if (document.querySelector('.stats-grid')) {
        this.animateStatCards();
      }

    } catch (e) {
      console.error('App init error:', e);
      this.hideLoader();
    }
  },

  showLoader() {
    const loader = document.getElementById('page-loader');
    if (loader) loader.style.display = 'flex';
  },

  hideLoader() {
    const loader = document.getElementById('page-loader');
    if (loader) {
      loader.style.opacity = '0';
      setTimeout(() => loader.style.display = 'none', 300);
    }
  },

  async updateNotifCount() {
    try {
      const notifs = await DB.getAll('notifications');
      const unread = notifs.filter(n => !n.lu).length;
      const badge = document.querySelector('.notif-badge');
      if (badge) {
        badge.textContent = unread;
        badge.style.display = unread > 0 ? 'flex' : 'none';
      }
    } catch(e) { /* ignore */ }
  },

  animateStatCards() {
    document.querySelectorAll('.stat-value[data-value]').forEach(el => {
      const target = parseFloat(el.dataset.value);
      if (!isNaN(target)) Utils.animateNumber(el, target);
    });
  }
};

// ===== START APP =====
document.addEventListener('DOMContentLoaded', async () => {
  // Check if logged in (protect pages other than login)
  const isLoginPage = window.location.pathname.includes('index.html') ||
    window.location.pathname === '/' ||
    window.location.pathname.endsWith('/');

  if (!isLoginPage) {
    const user = LS.get('current_user');
    if (!user) {
      window.location.href = '../index.html';
      return;
    }
  }

  await App.init();
});
