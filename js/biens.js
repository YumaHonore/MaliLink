/* ============================================
   MALILINK - Gestion des Biens
   ============================================ */

'use strict';

const Biens = {
  currentPage: 1,
  itemsPerPage: 10,
  sortField: 'dateAjout',
  sortDir: 'desc',
  filters: { search: '', categorie: '', statut: '', type: '', ville: '' },
  viewMode: 'table', // 'table' or 'grid'
  editingId: null,

  async init() {
    await this.loadBiens();
    this.initEvents();
  },

  async loadBiens() {
    try {
      const all = await DB.getAll('biens');
      this._allBiens = all;
      this.render();
    } catch(e) {
      console.error('loadBiens error:', e);
    }
  },

  getFiltered() {
    let data = [...(this._allBiens || [])];

    // Search
    if (this.filters.search) {
      const q = this.filters.search.toLowerCase();
      data = data.filter(b =>
        (b.titre && b.titre.toLowerCase().includes(q)) ||
        (b.reference && b.reference.toLowerCase().includes(q)) ||
        (b.localisation && b.localisation.toLowerCase().includes(q)) ||
        (b.categorie && b.categorie.toLowerCase().includes(q))
      );
    }

    // Filters
    if (this.filters.categorie) data = data.filter(b => b.categorie === this.filters.categorie);
    if (this.filters.statut) data = data.filter(b => b.statut === this.filters.statut);
    if (this.filters.type) data = data.filter(b => b.type === this.filters.type);
    if (this.filters.ville) data = data.filter(b => b.ville && b.ville.includes(this.filters.ville));

    // Sort
    data = Utils.sortBy(data, this.sortField, this.sortDir);

    return data;
  },

  render() {
    const filtered = this.getFiltered();
    const total = filtered.length;
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const page = filtered.slice(start, start + this.itemsPerPage);

    this.renderList(page);
    this.renderPagination(total);
    this.updateCount(total);
  },

  renderList(biens) {
    if (this.viewMode === 'grid') {
      this.renderGrid(biens);
    } else {
      this.renderTable(biens);
    }
  },

  renderTable(biens) {
    const tbody = document.getElementById('biens-tbody');
    if (!tbody) return;

    if (biens.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center" style="padding:40px"><div class="empty-state"><i class="fas fa-building"></i><h3>Aucun bien trouvé</h3><p>Aucun bien ne correspond à vos critères</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = biens.map(b => `
      <tr>
        <td><span style="font-size:11px;font-family:monospace;background:var(--gray-100);padding:3px 8px;border-radius:5px">${Utils.sanitize(b.reference || '')}</span></td>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div style="width:36px;height:36px;border-radius:8px;background:${Utils.getCategoryColor(b.categorie)};display:flex;align-items:center;justify-content:center;color:white;font-size:14px;flex-shrink:0">
              <i class="fas ${this.getCategoryIcon(b.categorie)}"></i>
            </div>
            <div>
              <div style="font-weight:600;font-size:13.5px">${Utils.sanitize(Utils.truncate(b.titre || '', 35))}</div>
              <div style="font-size:11.5px;color:var(--gray-500)">${Utils.sanitize(b.localisation || '')}</div>
            </div>
          </div>
        </td>
        <td><span class="badge badge-secondary">${Utils.sanitize(b.categorie || '')}</span></td>
        <td><span class="badge badge-info">${Utils.sanitize(b.type || '')}</span></td>
        <td style="font-weight:700;color:var(--primary-light)">${Utils.formatCurrency(b.prix)}</td>
        <td style="font-size:12.5px;color:var(--gray-500)">${b.surface ? b.surface + ' m²' : '—'}</td>
        <td>${this.getStatutBadge(b.statut)}</td>
        <td>
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm btn-info btn-icon" onclick="Biens.viewDetail(${b.id})" title="Voir"><i class="fas fa-eye"></i></button>
            <button class="btn btn-sm btn-warning btn-icon" onclick="Biens.openEdit(${b.id})" title="Modifier"><i class="fas fa-edit"></i></button>
            <button class="btn btn-sm btn-outline btn-icon" onclick="Biens.printBien(${b.id})" title="Imprimer"><i class="fas fa-print"></i></button>
            <button class="btn btn-sm btn-danger btn-icon" onclick="Biens.deleteBien(${b.id})" title="Supprimer"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  renderGrid(biens) {
    const container = document.getElementById('biens-grid');
    if (!container) return;
    container.style.display = 'grid';

    if (biens.length === 0) {
      container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-building"></i><h3>Aucun bien trouvé</h3></div>`;
      return;
    }

    container.innerHTML = biens.map(b => `
      <div class="property-card">
        <div class="property-img" style="background:linear-gradient(135deg, ${Utils.getCategoryColor(b.categorie)}, ${Utils.getCategoryColor(b.categorie)}88)">
          <i class="fas ${this.getCategoryIcon(b.categorie)}" style="color:rgba(255,255,255,0.5);font-size:48px"></i>
          <div class="property-status-badge">${this.getStatutBadge(b.statut)}</div>
        </div>
        <div class="property-body">
          <div class="property-ref">${Utils.sanitize(b.reference || '')}</div>
          <div class="property-name">${Utils.sanitize(Utils.truncate(b.titre || '', 40))}</div>
          <div class="property-location"><i class="fas fa-map-marker-alt"></i> ${Utils.sanitize(b.localisation || '')}</div>
          <div class="property-price">${Utils.formatCurrency(b.prix)} <small>/${b.type === 'Location' ? 'mois' : ''}</small></div>
          <div class="property-meta">
            ${b.surface ? `<div class="property-meta-item"><i class="fas fa-ruler-combined"></i> ${b.surface} m²</div>` : ''}
            ${b.chambres ? `<div class="property-meta-item"><i class="fas fa-bed"></i> ${b.chambres} ch.</div>` : ''}
            ${b.sallesDeBain ? `<div class="property-meta-item"><i class="fas fa-bath"></i> ${b.sallesDeBain} SDB</div>` : ''}
          </div>
        </div>
        <div class="property-actions">
          <button class="btn btn-sm btn-primary" onclick="Biens.viewDetail(${b.id})" style="flex:1"><i class="fas fa-eye"></i> Voir</button>
          <button class="btn btn-sm btn-warning btn-icon" onclick="Biens.openEdit(${b.id})"><i class="fas fa-edit"></i></button>
          <button class="btn btn-sm btn-danger btn-icon" onclick="Biens.deleteBien(${b.id})"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    `).join('');
  },

  renderPagination(total) {
    const totalPages = Math.ceil(total / this.itemsPerPage);
    const container = document.getElementById('biens-pagination');
    if (!container) return;

    const start = (this.currentPage - 1) * this.itemsPerPage + 1;
    const end = Math.min(this.currentPage * this.itemsPerPage, total);

    container.innerHTML = `
      <div class="pagination-info">Affichage ${start}-${end} sur <strong>${total}</strong> biens</div>
      <div class="pagination-controls">
        <button class="page-btn" onclick="Biens.goPage(1)" ${this.currentPage === 1 ? 'disabled' : ''}><i class="fas fa-angle-double-left"></i></button>
        <button class="page-btn" onclick="Biens.goPage(${this.currentPage - 1})" ${this.currentPage === 1 ? 'disabled' : ''}><i class="fas fa-angle-left"></i></button>
        ${this.getPaginationButtons(totalPages)}
        <button class="page-btn" onclick="Biens.goPage(${this.currentPage + 1})" ${this.currentPage === totalPages ? 'disabled' : ''}><i class="fas fa-angle-right"></i></button>
        <button class="page-btn" onclick="Biens.goPage(${totalPages})" ${this.currentPage === totalPages ? 'disabled' : ''}><i class="fas fa-angle-double-right"></i></button>
      </div>
    `;
  },

  getPaginationButtons(totalPages) {
    const pages = [];
    const range = 2;
    for (let i = Math.max(1, this.currentPage - range); i <= Math.min(totalPages, this.currentPage + range); i++) {
      pages.push(`<button class="page-btn ${i === this.currentPage ? 'active' : ''}" onclick="Biens.goPage(${i})">${i}</button>`);
    }
    return pages.join('');
  },

  goPage(page) {
    const totalPages = Math.ceil(this.getFiltered().length / this.itemsPerPage);
    this.currentPage = Math.max(1, Math.min(page, totalPages));
    this.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  updateCount(total) {
    const el = document.getElementById('biens-count');
    if (el) el.textContent = total;
  },

  getStatutBadge(statut) {
    const map = {
      'Disponible': 'success',
      'Loué': 'warning',
      'Vendu': 'info',
      'Réservé': 'purple',
      'Indisponible': 'danger'
    };
    return `<span class="badge badge-${map[statut] || 'secondary'}">${Utils.sanitize(statut || '')}</span>`;
  },

  getCategoryIcon(cat) {
    const icons = {
      'Appartement': 'fa-building',
      'Maison': 'fa-home',
      'Immeuble': 'fa-city',
      'Bureau': 'fa-briefcase',
      'Magasin': 'fa-store',
      'Entrepôt': 'fa-warehouse',
      'Parcelle': 'fa-map',
      'Terrain': 'fa-map-marked-alt',
      'Véhicule': 'fa-car',
      'Machine': 'fa-cog',
      'Salle de conférence': 'fa-chalkboard',
      'Salle de fête': 'fa-glass-cheers',
      'Espace commercial': 'fa-shopping-bag'
    };
    return icons[cat] || 'fa-cube';
  },

  initEvents() {
    // Search
    const searchInput = document.getElementById('bien-search');
    if (searchInput) {
      const debouncedSearch = Utils.debounce(() => {
        this.filters.search = searchInput.value;
        this.currentPage = 1;
        this.render();
      }, 300);
      searchInput.addEventListener('input', debouncedSearch);
    }

    // Filters
    ['categorie', 'statut', 'type'].forEach(f => {
      const sel = document.getElementById(`filter-${f}`);
      if (sel) {
        sel.addEventListener('change', () => {
          this.filters[f] = sel.value;
          this.currentPage = 1;
          this.render();
        });
      }
    });

    // View toggle
    document.getElementById('view-table')?.addEventListener('click', () => this.setView('table'));
    document.getElementById('view-grid')?.addEventListener('click', () => this.setView('grid'));

    // Add button
    document.getElementById('btn-add-bien')?.addEventListener('click', () => this.openAdd());

    // Sort
    document.querySelectorAll('[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const field = th.dataset.sort;
        if (this.sortField === field) {
          this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
          this.sortField = field;
          this.sortDir = 'asc';
        }
        this.render();
      });
    });

    // Form submit
    document.getElementById('form-bien')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveBien();
    });

    // Photo upload
    const photoInput = document.getElementById('bien-photos');
    if (photoInput) {
      photoInput.addEventListener('change', (e) => this.handlePhotos(e));
    }

    const uploadArea = document.getElementById('upload-area');
    if (uploadArea) {
      uploadArea.addEventListener('dragover', (e) => { e.preventDefault(); uploadArea.classList.add('dragover'); });
      uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
      uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        if (photoInput) { photoInput.files = e.dataTransfer.files; this.handlePhotos({ target: photoInput }); }
      });
    }
  },

  setView(mode) {
    this.viewMode = mode;
    const tableView = document.getElementById('biens-table-view');
    const gridView = document.getElementById('biens-grid');

    if (mode === 'grid') {
      tableView?.classList.add('d-none');
      gridView?.classList.remove('d-none');
      document.getElementById('view-table')?.classList.remove('active');
      document.getElementById('view-grid')?.classList.add('active');
    } else {
      tableView?.classList.remove('d-none');
      gridView?.classList.add('d-none');
      document.getElementById('view-table')?.classList.add('active');
      document.getElementById('view-grid')?.classList.remove('active');
    }
    this.render();
  },

  openAdd() {
    this.editingId = null;
    document.getElementById('modal-bien-title').textContent = 'Ajouter un Bien';
    document.getElementById('form-bien')?.reset();
    document.getElementById('preview-photos').innerHTML = '';
    // Auto-generate reference
    const refInput = document.getElementById('bien-reference');
    if (refInput) refInput.value = Utils.generateRef('BN');
    Modal.open('modal-bien');
  },

  async openEdit(id) {
    try {
      const bien = await DB.get('biens', id);
      if (!bien) return;

      this.editingId = id;
      document.getElementById('modal-bien-title').textContent = 'Modifier le Bien';

      // Fill form
      const fields = ['reference', 'titre', 'categorie', 'type', 'localisation', 'commune', 'ville', 'description', 'prix', 'surface', 'chambres', 'sallesDeBain', 'statut'];
      fields.forEach(f => {
        const input = document.getElementById(`bien-${f}`);
        if (input) input.value = bien[f] || '';
      });

      Modal.open('modal-bien');
    } catch(e) {
      Toast.error('Erreur', 'Impossible de charger le bien');
    }
  },

  async viewDetail(id) {
    try {
      const bien = await DB.get('biens', id);
      if (!bien) return;

      const agents = await DB.getAll('agents');
      const agent = agents.find(a => a.id === bien.agentId);

      const content = document.getElementById('modal-detail-content');
      if (!content) return;

      content.innerHTML = `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:20px">
          <div>
            <div style="background:linear-gradient(135deg,${Utils.getCategoryColor(bien.categorie)},${Utils.getCategoryColor(bien.categorie)}88);border-radius:12px;height:160px;display:flex;align-items:center;justify-content:center;color:rgba(255,255,255,0.5)">
              <i class="fas ${this.getCategoryIcon(bien.categorie)}" style="font-size:60px"></i>
            </div>
          </div>
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
              ${this.getStatutBadge(bien.statut)}
              <span class="badge badge-info">${Utils.sanitize(bien.type || '')}</span>
            </div>
            <div style="font-size:11px;color:var(--gray-400);font-family:monospace;background:var(--gray-100);padding:4px 10px;border-radius:5px;display:inline-block;margin-bottom:8px">${Utils.sanitize(bien.reference || '')}</div>
            <h3 style="font-size:18px;font-weight:800;color:var(--gray-900);margin-bottom:6px">${Utils.sanitize(bien.titre || '')}</h3>
            <div style="display:flex;align-items:center;gap:6px;color:var(--gray-500);font-size:13px;margin-bottom:12px">
              <i class="fas fa-map-marker-alt" style="color:var(--danger)"></i> ${Utils.sanitize(bien.localisation || '')}
            </div>
            <div style="font-size:24px;font-weight:900;color:var(--primary-light)">${Utils.formatCurrency(bien.prix)}</div>
          </div>
        </div>
        <div class="divider"></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:16px 0">
          ${bien.surface ? `<div class="text-center" style="background:var(--gray-50);border-radius:10px;padding:12px"><i class="fas fa-ruler-combined" style="color:var(--primary-light);font-size:20px"></i><div style="font-size:16px;font-weight:700;margin-top:6px">${bien.surface} m²</div><div style="font-size:11px;color:var(--gray-500)">Surface</div></div>` : ''}
          ${bien.chambres ? `<div class="text-center" style="background:var(--gray-50);border-radius:10px;padding:12px"><i class="fas fa-bed" style="color:var(--primary-light);font-size:20px"></i><div style="font-size:16px;font-weight:700;margin-top:6px">${bien.chambres}</div><div style="font-size:11px;color:var(--gray-500)">Chambres</div></div>` : ''}
          ${bien.sallesDeBain ? `<div class="text-center" style="background:var(--gray-50);border-radius:10px;padding:12px"><i class="fas fa-bath" style="color:var(--primary-light);font-size:20px"></i><div style="font-size:16px;font-weight:700;margin-top:6px">${bien.sallesDeBain}</div><div style="font-size:11px;color:var(--gray-500)">Salles de bain</div></div>` : ''}
          ${bien.categorie ? `<div class="text-center" style="background:var(--gray-50);border-radius:10px;padding:12px"><i class="fas ${this.getCategoryIcon(bien.categorie)}" style="color:${Utils.getCategoryColor(bien.categorie)};font-size:20px"></i><div style="font-size:13px;font-weight:700;margin-top:6px">${bien.categorie}</div><div style="font-size:11px;color:var(--gray-500)">Catégorie</div></div>` : ''}
        </div>
        ${bien.description ? `<div class="divider"></div><div><strong style="font-size:13px;color:var(--gray-700)">Description</strong><p style="margin-top:8px;font-size:14px;color:var(--gray-600);line-height:1.6">${Utils.sanitize(bien.description)}</p></div>` : ''}
        ${agent ? `<div class="divider"></div><div class="d-flex align-center gap-12" style="padding:12px;background:var(--gray-50);border-radius:10px"><div class="avatar">${Utils.getInitials(agent.prenom + ' ' + agent.nom)}</div><div><div style="font-weight:600;font-size:13.5px">${agent.prenom} ${agent.nom}</div><div style="font-size:12px;color:var(--gray-500)">${agent.poste}</div></div></div>` : ''}
        <div class="divider"></div>
        <div style="font-size:12px;color:var(--gray-400)">Ajouté le ${Utils.formatDate(bien.dateAjout)}</div>
      `;

      document.getElementById('modal-detail-title').textContent = Utils.truncate(bien.titre || 'Détail du Bien', 40);
      Modal.open('modal-detail');
    } catch(e) {
      Toast.error('Erreur', 'Impossible de charger les détails');
    }
  },

  async saveBien() {
    const fields = ['reference', 'titre', 'categorie', 'type', 'localisation', 'commune', 'ville', 'description', 'prix', 'surface', 'chambres', 'sallesDeBain', 'statut'];
    const data = {};

    fields.forEach(f => {
      const input = document.getElementById(`bien-${f}`);
      if (input) data[f] = input.value;
    });

    // Validation
    if (!data.titre || !data.categorie || !data.prix) {
      Toast.warning('Validation', 'Veuillez remplir les champs obligatoires');
      return;
    }

    data.prix = parseFloat(data.prix) || 0;
    data.surface = parseFloat(data.surface) || 0;
    data.chambres = parseInt(data.chambres) || 0;
    data.sallesDeBain = parseInt(data.sallesDeBain) || 0;
    data.dateAjout = data.dateAjout || new Date().toISOString().split('T')[0];

    // Get photos from preview
    const previewPhotos = document.querySelectorAll('#preview-photos .photo-item');
    data.photos = Array.from(previewPhotos).map(p => p.dataset.src || '');

    try {
      if (this.editingId) {
        await DB.update('biens', { ...data, id: this.editingId });
        Toast.success('Modifié', 'Le bien a été mis à jour avec succès');
      } else {
        await DB.add('biens', data);
        Toast.success('Ajouté', 'Le nouveau bien a été enregistré');
      }

      Modal.close('modal-bien');
      await this.loadBiens();
    } catch(e) {
      Toast.error('Erreur', 'Impossible de sauvegarder le bien');
    }
  },

  async deleteBien(id) {
    Modal.confirm(
      'Supprimer le bien',
      'Cette action est irréversible. Êtes-vous sûr de vouloir supprimer ce bien ?',
      async () => {
        try {
          await DB.delete('biens', id);
          Toast.success('Supprimé', 'Le bien a été supprimé');
          await this.loadBiens();
        } catch(e) {
          Toast.error('Erreur', 'Impossible de supprimer');
        }
      }
    );
  },

  async printBien(id) {
    try {
      const bien = await DB.get('biens', id);
      if (!bien) return;

      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Bien - ${bien.reference}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20mm; }
            h1 { color: #1a3a5c; font-size: 24px; margin-bottom: 4px; }
            .ref { font-size: 12px; color: #666; font-family: monospace; background: #f0f0f0; padding: 3px 8px; border-radius: 4px; display: inline-block; margin-bottom: 16px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th { background: #1a3a5c; color: white; padding: 10px; text-align: left; font-size: 13px; }
            td { padding: 9px 10px; border-bottom: 1px solid #eee; font-size: 13px; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #1a3a5c; padding-bottom: 12px; margin-bottom: 16px; }
            .company { font-size: 12px; color: #666; }
            .price { font-size: 20px; font-weight: bold; color: #2563a8; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1>MALILINK</h1>
              <div class="company">AUTO-LUBUMBASHI</div>
            </div>
            <div class="company">Imprimé le ${Utils.formatDate(new Date())}</div>
          </div>
          <h2>${bien.titre}</h2>
          <div class="ref">${bien.reference}</div>
          <div class="price">${Utils.formatCurrency(bien.prix)}</div>
          <table>
            <tr><th>Propriété</th><th>Valeur</th></tr>
            <tr><td>Catégorie</td><td>${bien.categorie}</td></tr>
            <tr><td>Type</td><td>${bien.type}</td></tr>
            <tr><td>Localisation</td><td>${bien.localisation}</td></tr>
            <tr><td>Surface</td><td>${bien.surface ? bien.surface + ' m²' : '—'}</td></tr>
            <tr><td>Chambres</td><td>${bien.chambres || '—'}</td></tr>
            <tr><td>Statut</td><td>${bien.statut}</td></tr>
            <tr><td>Date d'ajout</td><td>${Utils.formatDate(bien.dateAjout)}</td></tr>
          </table>
          ${bien.description ? `<h3 style="margin-top:16px">Description</h3><p>${bien.description}</p>` : ''}
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    } catch(e) {
      Toast.error('Erreur', 'Impossible d\'imprimer');
    }
  },

  handlePhotos(e) {
    const files = Array.from(e.target.files);
    const preview = document.getElementById('preview-photos');
    if (!preview) return;

    files.forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const div = document.createElement('div');
        div.className = 'photo-item';
        div.dataset.src = ev.target.result;
        div.style.cssText = 'position:relative;display:inline-block;margin:4px';
        div.innerHTML = `
          <img src="${ev.target.result}" style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:2px solid var(--gray-200)">
          <button onclick="this.parentElement.remove()" style="position:absolute;top:-6px;right:-6px;background:var(--danger);color:white;border:none;border-radius:50%;width:20px;height:20px;cursor:pointer;font-size:10px;display:flex;align-items:center;justify-content:center">×</button>
        `;
        preview.appendChild(div);
      };
      reader.readAsDataURL(file);
    });
  },

  async exportCSV() {
    const data = this.getFiltered();
    const headers = ['Référence', 'Titre', 'Catégorie', 'Type', 'Localisation', 'Prix', 'Surface', 'Statut', 'Date'];
    const rows = data.map(b => [b.reference, b.titre, b.categorie, b.type, b.localisation, b.prix, b.surface, b.statut, Utils.formatDate(b.dateAjout)]);

    const csv = [headers, ...rows].map(r => r.map(c => `"${c || ''}"`).join(',')).join('\n');
    Utils.downloadFile('\uFEFF' + csv, `biens_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8');
    Toast.success('Export', 'Fichier CSV téléchargé');
  }
};

// Init
document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('biens-tbody') || document.getElementById('biens-grid')) {
    Biens.init();
  }
});
