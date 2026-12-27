/* ============================================
   MALILINK - Gestion des Clients
   ============================================ */

'use strict';

const Clients = {
  currentPage: 1,
  itemsPerPage: 10,
  filters: { search: '', type: '', statut: '' },
  editingId: null,

  async init() {
    await this.loadClients();
    this.initEvents();
  },

  async loadClients() {
    try {
      this._allClients = await DB.getAll('clients');
      this.render();
    } catch(e) { console.error('loadClients error:', e); }
  },

  getFiltered() {
    let data = [...(this._allClients || [])];
    if (this.filters.search) {
      const q = this.filters.search.toLowerCase();
      data = data.filter(c =>
        `${c.nom} ${c.postnom} ${c.prenom}`.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.telephone && c.telephone.includes(q))
      );
    }
    if (this.filters.type) data = data.filter(c => c.type === this.filters.type);
    if (this.filters.statut) data = data.filter(c => c.statut === this.filters.statut);
    return data;
  },

  render() {
    const filtered = this.getFiltered();
    const total = filtered.length;
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const page = filtered.slice(start, start + this.itemsPerPage);
    this.renderTable(page);
    this.renderPagination(total);
    const countEl = document.getElementById('clients-count');
    if (countEl) countEl.textContent = total;
  },

  renderTable(clients) {
    const tbody = document.getElementById('clients-tbody');
    if (!tbody) return;

    if (clients.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:40px"><div class="empty-state"><i class="fas fa-users"></i><h3>Aucun client trouvé</h3></div></td></tr>`;
      return;
    }

    tbody.innerHTML = clients.map(c => `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div class="avatar">${Utils.getInitials(c.prenom + ' ' + c.nom)}</div>
            <div>
              <div style="font-weight:700;font-size:13.5px">${Utils.sanitize(c.nom)} ${Utils.sanitize(c.postnom || '')} ${Utils.sanitize(c.prenom)}</div>
              <div style="font-size:12px;color:var(--gray-500)">${Utils.sanitize(c.profession || '—')}</div>
            </div>
          </div>
        </td>
        <td><div style="font-size:13px">${Utils.sanitize(c.telephone || '—')}</div><div style="font-size:12px;color:var(--gray-400)">${Utils.sanitize(c.email || '—')}</div></td>
        <td style="font-size:13px;color:var(--gray-600)">${Utils.sanitize(c.adresse || '—')}</td>
        <td><span class="badge badge-${this.getTypeBadge(c.type)}">${Utils.sanitize(c.type || '—')}</span></td>
        <td><span class="badge badge-${c.statut === 'Actif' ? 'success' : 'secondary'}">${Utils.sanitize(c.statut || '—')}</span></td>
        <td style="font-size:12px;color:var(--gray-500)">${Utils.formatDate(c.dateCreation)}</td>
        <td>
          <div style="display:flex;gap:4px">
            <button class="btn btn-sm btn-info btn-icon" onclick="Clients.viewDetail(${c.id})" title="Voir"><i class="fas fa-eye"></i></button>
            <button class="btn btn-sm btn-warning btn-icon" onclick="Clients.openEdit(${c.id})" title="Modifier"><i class="fas fa-edit"></i></button>
            <button class="btn btn-sm btn-danger btn-icon" onclick="Clients.deleteClient(${c.id})" title="Supprimer"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  getTypeBadge(type) {
    const map = { 'Acheteur': 'primary', 'Locataire': 'warning', 'Investisseur': 'purple', 'Vendeur': 'info' };
    return map[type] || 'secondary';
  },

  renderPagination(total) {
    const totalPages = Math.ceil(total / this.itemsPerPage);
    const container = document.getElementById('clients-pagination');
    if (!container) return;
    const start = (this.currentPage - 1) * this.itemsPerPage + 1;
    const end = Math.min(this.currentPage * this.itemsPerPage, total);
    container.innerHTML = `
      <div class="pagination-info">Affichage ${start}-${end} sur <strong>${total}</strong></div>
      <div class="pagination-controls">
        <button class="page-btn" onclick="Clients.goPage(${this.currentPage-1})" ${this.currentPage===1?'disabled':''}><i class="fas fa-angle-left"></i></button>
        ${Array.from({length:Math.min(totalPages,5)},(_, i)=>`<button class="page-btn ${i+1===this.currentPage?'active':''}" onclick="Clients.goPage(${i+1})">${i+1}</button>`).join('')}
        <button class="page-btn" onclick="Clients.goPage(${this.currentPage+1})" ${this.currentPage===totalPages?'disabled':''}><i class="fas fa-angle-right"></i></button>
      </div>
    `;
  },

  goPage(page) {
    const totalPages = Math.ceil(this.getFiltered().length / this.itemsPerPage);
    this.currentPage = Math.max(1, Math.min(page, totalPages));
    this.render();
  },

  initEvents() {
    const searchInput = document.getElementById('client-search');
    if (searchInput) {
      const debouncedSearch = Utils.debounce(() => {
        this.filters.search = searchInput.value;
        this.currentPage = 1;
        this.render();
      }, 300);
      searchInput.addEventListener('input', debouncedSearch);
    }
    ['type', 'statut'].forEach(f => {
      const sel = document.getElementById(`filter-${f}`);
      if (sel) sel.addEventListener('change', () => {
        this.filters[f] = sel.value;
        this.currentPage = 1;
        this.render();
      });
    });

    document.getElementById('btn-add-client')?.addEventListener('click', () => this.openAdd());
    document.getElementById('form-client')?.addEventListener('submit', (e) => { e.preventDefault(); this.saveClient(); });
  },

  openAdd() {
    this.editingId = null;
    document.getElementById('modal-client-title').textContent = 'Ajouter un Client';
    document.getElementById('form-client')?.reset();
    Modal.open('modal-client');
  },

  async openEdit(id) {
    const client = await DB.get('clients', id);
    if (!client) return;
    this.editingId = id;
    document.getElementById('modal-client-title').textContent = 'Modifier le Client';
    const fields = ['nom', 'postnom', 'prenom', 'telephone', 'email', 'adresse', 'profession', 'piece_identite', 'type', 'statut'];
    fields.forEach(f => {
      const input = document.getElementById(`client-${f}`);
      if (input) input.value = client[f] || '';
    });
    Modal.open('modal-client');
  },

  async viewDetail(id) {
    const client = await DB.get('clients', id);
    if (!client) return;

    const contrats = await DB.getAll('contrats');
    const paiements = await DB.getAll('paiements');
    const biens = await DB.getAll('biens');

    const clientContrats = contrats.filter(c => c.clientId === id);
    const clientPaiements = paiements.filter(p => p.clientId === id);
    const totalPaye = clientPaiements.filter(p => p.statut === 'Payé').reduce((s, p) => s + p.montant, 0);

    const content = document.getElementById('modal-detail-content');
    if (!content) return;

    content.innerHTML = `
      <div style="display:flex;align-items:center;gap:16px;padding-bottom:20px;border-bottom:1px solid var(--gray-100);margin-bottom:20px">
        <div class="avatar avatar-xl" style="background:linear-gradient(135deg,#2563a8,#8b5cf6)">${Utils.getInitials(client.prenom + ' ' + client.nom)}</div>
        <div>
          <h3 style="font-size:20px;font-weight:800">${client.nom} ${client.postnom || ''} ${client.prenom}</h3>
          <div style="font-size:14px;color:var(--gray-500)">${client.profession || '—'}</div>
          <span class="badge badge-${this.getTypeBadge(client.type)}" style="margin-top:6px">${client.type || ''}</span>
        </div>
      </div>
      <div class="grid-2">
        <div><label class="form-label">Téléphone</label><p style="font-size:14px">${client.telephone || '—'}</p></div>
        <div><label class="form-label">Email</label><p style="font-size:14px">${client.email || '—'}</p></div>
        <div><label class="form-label">Adresse</label><p style="font-size:14px">${client.adresse || '—'}</p></div>
        <div><label class="form-label">Pièce d'identité</label><p style="font-size:14px">${client.piece_identite || '—'}</p></div>
      </div>
      <div class="divider"></div>
      <div class="grid-3" style="text-align:center;gap:12px">
        <div style="background:rgba(37,99,168,0.06);border-radius:10px;padding:14px">
          <div style="font-size:22px;font-weight:800;color:var(--primary-light)">${clientContrats.length}</div>
          <div style="font-size:12px;color:var(--gray-500)">Contrats</div>
        </div>
        <div style="background:rgba(34,197,94,0.06);border-radius:10px;padding:14px">
          <div style="font-size:22px;font-weight:800;color:var(--success)">${clientPaiements.length}</div>
          <div style="font-size:12px;color:var(--gray-500)">Paiements</div>
        </div>
        <div style="background:rgba(245,158,11,0.06);border-radius:10px;padding:14px">
          <div style="font-size:16px;font-weight:800;color:var(--warning)">${Utils.formatCurrency(totalPaye)}</div>
          <div style="font-size:12px;color:var(--gray-500)">Total payé</div>
        </div>
      </div>
      ${clientContrats.length > 0 ? `
        <div class="divider"></div>
        <strong style="font-size:13px">Historique des contrats</strong>
        <div style="margin-top:10px">
          ${clientContrats.map(c => {
            const bien = biens.find(b => b.id === c.bienId);
            return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px;background:var(--gray-50);border-radius:8px;margin-bottom:6px">
              <div><div style="font-size:13px;font-weight:600">${c.numero}</div><div style="font-size:12px;color:var(--gray-500)">${bien?.titre || 'Bien supprimé'}</div></div>
              <span class="badge badge-${c.statut === 'Actif' ? 'success' : 'secondary'}">${c.statut}</span>
            </div>`;
          }).join('')}
        </div>
      ` : ''}
    `;

    document.getElementById('modal-detail-title').textContent = `${client.prenom} ${client.nom}`;
    Modal.open('modal-detail');
  },

  async saveClient() {
    const fields = ['nom', 'postnom', 'prenom', 'telephone', 'email', 'adresse', 'profession', 'piece_identite', 'type', 'statut'];
    const data = {};
    fields.forEach(f => {
      const input = document.getElementById(`client-${f}`);
      if (input) data[f] = input.value;
    });

    if (!data.nom || !data.prenom || !data.telephone) {
      Toast.warning('Validation', 'Nom, prénom et téléphone sont obligatoires');
      return;
    }

    data.dateCreation = data.dateCreation || new Date().toISOString().split('T')[0];

    try {
      if (this.editingId) {
        await DB.update('clients', { ...data, id: this.editingId });
        Toast.success('Modifié', 'Client mis à jour');
      } else {
        await DB.add('clients', data);
        Toast.success('Ajouté', 'Nouveau client enregistré');
      }
      Modal.close('modal-client');
      await this.loadClients();
    } catch(e) {
      Toast.error('Erreur', 'Impossible de sauvegarder');
    }
  },

  async deleteClient(id) {
    Modal.confirm('Supprimer le client', 'Voulez-vous vraiment supprimer ce client ?', async () => {
      await DB.delete('clients', id);
      Toast.success('Supprimé', 'Client supprimé');
      await this.loadClients();
    });
  },

  async exportCSV() {
    const data = this.getFiltered();
    const headers = ['Nom', 'Postnom', 'Prénom', 'Téléphone', 'Email', 'Profession', 'Type', 'Statut'];
    const rows = data.map(c => [c.nom, c.postnom, c.prenom, c.telephone, c.email, c.profession, c.type, c.statut]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c || ''}"`).join(',')).join('\n');
    Utils.downloadFile('\uFEFF' + csv, `clients_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8');
    Toast.success('Export', 'Fichier CSV téléchargé');
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('clients-tbody')) Clients.init();
});
