/* ============================================
   MALILINK - Gestion des Contrats
   ============================================ */

'use strict';

const Contrats = {
  currentPage: 1,
  itemsPerPage: 10,
  filters: { search: '', type: '', statut: '' },
  editingId: null,

  async init() {
    await this.loadAll();
    await this.loadContrats();
    this.initEvents();
  },

  async loadAll() {
    this._biens = await DB.getAll('biens');
    this._clients = await DB.getAll('clients');
    this._agents = await DB.getAll('agents');
  },

  async loadContrats() {
    try {
      this._allContrats = await DB.getAll('contrats');
      this.render();
    } catch(e) { console.error('loadContrats error:', e); }
  },

  getFiltered() {
    let data = [...(this._allContrats || [])];
    if (this.filters.search) {
      const q = this.filters.search.toLowerCase();
      data = data.filter(c =>
        (c.numero && c.numero.toLowerCase().includes(q)) ||
        (this.getClientName(c.clientId).toLowerCase().includes(q)) ||
        (this.getBienTitre(c.bienId).toLowerCase().includes(q))
      );
    }
    if (this.filters.type) data = data.filter(c => c.type === this.filters.type);
    if (this.filters.statut) data = data.filter(c => c.statut === this.filters.statut);
    return data;
  },

  getClientName(id) {
    const c = (this._clients || []).find(x => x.id === id);
    return c ? `${c.prenom} ${c.nom}` : '—';
  },

  getBienTitre(id) {
    const b = (this._biens || []).find(x => x.id === id);
    return b ? b.titre : '—';
  },

  getAgentName(id) {
    const a = (this._agents || []).find(x => x.id === id);
    return a ? `${a.prenom} ${a.nom}` : '—';
  },

  render() {
    const filtered = this.getFiltered();
    const total = filtered.length;
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const page = filtered.slice(start, start + this.itemsPerPage);
    this.renderTable(page);
    this.renderPagination(total);
    const countEl = document.getElementById('contrats-count');
    if (countEl) countEl.textContent = total;
  },

  renderTable(contrats) {
    const tbody = document.getElementById('contrats-tbody');
    if (!tbody) return;

    if (contrats.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="padding:40px;text-align:center"><div class="empty-state"><i class="fas fa-file-contract"></i><h3>Aucun contrat trouvé</h3></div></td></tr>`;
      return;
    }

    tbody.innerHTML = contrats.map(c => {
      const isExpiringSoon = c.dateFin && this.isExpiringSoon(c.dateFin);
      return `
        <tr ${isExpiringSoon ? 'style="background:rgba(245,158,11,0.04)"' : ''}>
          <td><span style="font-family:monospace;font-size:12px;background:var(--gray-100);padding:3px 8px;border-radius:5px;font-weight:600">${Utils.sanitize(c.numero || '')}</span></td>
          <td><span class="badge badge-${c.type === 'Vente' ? 'primary' : c.type === 'Location' ? 'success' : 'warning'}">${Utils.sanitize(c.type || '')}</span></td>
          <td>
            <div style="font-size:13px;font-weight:600">${Utils.sanitize(Utils.truncate(this.getBienTitre(c.bienId), 30))}</div>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:8px">
              <div class="avatar avatar-sm">${Utils.getInitials(this.getClientName(c.clientId))}</div>
              <span style="font-size:13px">${Utils.sanitize(this.getClientName(c.clientId))}</span>
            </div>
          </td>
          <td style="font-weight:700;color:var(--primary-light)">${Utils.formatCurrency(c.montant)}</td>
          <td>
            <div style="font-size:12px">${Utils.formatDate(c.dateDebut)}</div>
            ${c.dateFin ? `<div style="font-size:12px;color:${isExpiringSoon?'var(--warning)':'var(--gray-400)'}">${Utils.formatDate(c.dateFin)} ${isExpiringSoon?'<i class="fas fa-exclamation-triangle" style="font-size:10px"></i>':''}</div>` : ''}
          </td>
          <td><span class="badge badge-${this.getStatutBadge(c.statut)}">${Utils.sanitize(c.statut || '')}</span></td>
          <td>
            <div style="display:flex;gap:4px">
              <button class="btn btn-sm btn-info btn-icon" onclick="Contrats.viewDetail(${c.id})" title="Voir"><i class="fas fa-eye"></i></button>
              <button class="btn btn-sm btn-success btn-icon" onclick="Contrats.generatePDF(${c.id})" title="PDF"><i class="fas fa-file-pdf"></i></button>
              <button class="btn btn-sm btn-warning btn-icon" onclick="Contrats.openEdit(${c.id})" title="Modifier"><i class="fas fa-edit"></i></button>
              <button class="btn btn-sm btn-danger btn-icon" onclick="Contrats.deleteContrat(${c.id})" title="Supprimer"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  getStatutBadge(statut) {
    const map = { 'Actif': 'success', 'Terminé': 'secondary', 'Résilié': 'danger', 'Suspendu': 'warning' };
    return map[statut] || 'secondary';
  },

  isExpiringSoon(dateFin) {
    const fin = new Date(dateFin);
    const now = new Date();
    const diff = (fin - now) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  },

  renderPagination(total) {
    const totalPages = Math.ceil(total / this.itemsPerPage);
    const container = document.getElementById('contrats-pagination');
    if (!container) return;
    const start = (this.currentPage - 1) * this.itemsPerPage + 1;
    const end = Math.min(this.currentPage * this.itemsPerPage, total);
    container.innerHTML = `
      <div class="pagination-info">Affichage ${start}-${end} sur <strong>${total}</strong></div>
      <div class="pagination-controls">
        <button class="page-btn" onclick="Contrats.goPage(${this.currentPage-1})" ${this.currentPage===1?'disabled':''}><i class="fas fa-angle-left"></i></button>
        ${Array.from({length:Math.min(totalPages,5)},(_,i)=>`<button class="page-btn ${i+1===this.currentPage?'active':''}" onclick="Contrats.goPage(${i+1})">${i+1}</button>`).join('')}
        <button class="page-btn" onclick="Contrats.goPage(${this.currentPage+1})" ${this.currentPage===totalPages?'disabled':''}><i class="fas fa-angle-right"></i></button>
      </div>
    `;
  },

  goPage(page) {
    const totalPages = Math.ceil(this.getFiltered().length / this.itemsPerPage);
    this.currentPage = Math.max(1, Math.min(page, totalPages));
    this.render();
  },

  initEvents() {
    const searchInput = document.getElementById('contrat-search');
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

    document.getElementById('btn-add-contrat')?.addEventListener('click', () => this.openAdd());
    document.getElementById('form-contrat')?.addEventListener('submit', (e) => { e.preventDefault(); this.saveContrat(); });

    // Populate selects
    this.populateSelects();
  },

  populateSelects() {
    const bienSel = document.getElementById('contrat-bienId');
    const clientSel = document.getElementById('contrat-clientId');
    const agentSel = document.getElementById('contrat-agentId');

    if (bienSel) {
      bienSel.innerHTML = '<option value="">-- Sélectionner un bien --</option>' +
        (this._biens || []).map(b => `<option value="${b.id}">${b.reference} - ${Utils.truncate(b.titre, 40)}</option>`).join('');
    }
    if (clientSel) {
      clientSel.innerHTML = '<option value="">-- Sélectionner un client --</option>' +
        (this._clients || []).map(c => `<option value="${c.id}">${c.nom} ${c.prenom}</option>`).join('');
    }
    if (agentSel) {
      agentSel.innerHTML = '<option value="">-- Sélectionner un agent --</option>' +
        (this._agents || []).map(a => `<option value="${a.id}">${a.prenom} ${a.nom}</option>`).join('');
    }
  },

  openAdd() {
    this.editingId = null;
    document.getElementById('modal-contrat-title').textContent = 'Nouveau Contrat';
    document.getElementById('form-contrat')?.reset();
    const numInput = document.getElementById('contrat-numero');
    if (numInput) numInput.value = Utils.generateRef('CONT');
    this.populateSelects();
    Modal.open('modal-contrat');
  },

  async openEdit(id) {
    const contrat = await DB.get('contrats', id);
    if (!contrat) return;
    this.editingId = id;
    document.getElementById('modal-contrat-title').textContent = 'Modifier le Contrat';
    const fields = ['numero', 'type', 'bienId', 'clientId', 'agentId', 'dateDebut', 'dateFin', 'montant', 'periodicite', 'caution', 'statut', 'clausesSpeciales'];
    fields.forEach(f => {
      const input = document.getElementById(`contrat-${f}`);
      if (input) input.value = contrat[f] || '';
    });
    this.populateSelects();
    Modal.open('modal-contrat');
  },

  async viewDetail(id) {
    const contrat = await DB.get('contrats', id);
    if (!contrat) return;

    const paiements = await DB.getAll('paiements');
    const contratPaiements = paiements.filter(p => p.contratId === id);
    const totalPaye = contratPaiements.filter(p => p.statut === 'Payé').reduce((s, p) => s + p.montant, 0);

    const content = document.getElementById('modal-detail-content');
    if (!content) return;

    content.innerHTML = `
      <div style="background:linear-gradient(135deg,var(--primary-dark),var(--primary-light));color:white;border-radius:12px;padding:20px;margin-bottom:20px">
        <div style="font-size:12px;opacity:0.7;margin-bottom:4px">${contrat.type}</div>
        <div style="font-size:20px;font-weight:800;font-family:monospace">${contrat.numero}</div>
        <div style="margin-top:8px;display:flex;align-items:center;gap:12px">
          <span style="background:rgba(255,255,255,0.2);padding:3px 12px;border-radius:20px;font-size:12px">${contrat.statut}</span>
        </div>
      </div>
      <div class="grid-2" style="gap:12px">
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Bien</div>
          <div style="font-size:14px;font-weight:600">${Utils.sanitize(Utils.truncate(this.getBienTitre(contrat.bienId), 35))}</div>
        </div>
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Client</div>
          <div style="font-size:14px;font-weight:600">${Utils.sanitize(this.getClientName(contrat.clientId))}</div>
        </div>
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Montant</div>
          <div style="font-size:18px;font-weight:800;color:var(--primary-light)">${Utils.formatCurrency(contrat.montant)}</div>
        </div>
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Périodicité</div>
          <div style="font-size:14px;font-weight:600">${contrat.periodicite || '—'}</div>
        </div>
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Date début</div>
          <div style="font-size:14px;font-weight:600">${Utils.formatDate(contrat.dateDebut)}</div>
        </div>
        <div style="background:var(--gray-50);border-radius:10px;padding:14px">
          <div style="font-size:11px;color:var(--gray-400);font-weight:700;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px">Date fin</div>
          <div style="font-size:14px;font-weight:600">${Utils.formatDate(contrat.dateFin) || '—'}</div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="grid-2" style="gap:12px">
        <div style="text-align:center;background:rgba(34,197,94,0.06);border-radius:10px;padding:14px">
          <div style="font-size:20px;font-weight:800;color:var(--success)">${Utils.formatCurrency(totalPaye)}</div>
          <div style="font-size:12px;color:var(--gray-500)">Total payé</div>
        </div>
        <div style="text-align:center;background:rgba(245,158,11,0.06);border-radius:10px;padding:14px">
          <div style="font-size:20px;font-weight:800;color:var(--warning)">${contratPaiements.length}</div>
          <div style="font-size:12px;color:var(--gray-500)">Paiements effectués</div>
        </div>
      </div>
      ${contrat.clausesSpeciales ? `<div class="divider"></div><div><strong style="font-size:13px">Clauses spéciales</strong><p style="margin-top:8px;font-size:13.5px;color:var(--gray-600)">${Utils.sanitize(contrat.clausesSpeciales)}</p></div>` : ''}
      <div class="divider"></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-success" onclick="Contrats.generatePDF(${id})"><i class="fas fa-file-pdf"></i> Télécharger PDF</button>
        <button class="btn btn-primary" onclick="Contrats.generateRecu(${id})"><i class="fas fa-receipt"></i> Générer Reçu</button>
      </div>
    `;

    document.getElementById('modal-detail-title').textContent = `Contrat ${contrat.numero}`;
    Modal.open('modal-detail');
  },

  async saveContrat() {
    const fields = ['numero', 'type', 'bienId', 'clientId', 'agentId', 'dateDebut', 'dateFin', 'montant', 'periodicite', 'caution', 'statut', 'clausesSpeciales'];
    const data = {};
    fields.forEach(f => {
      const input = document.getElementById(`contrat-${f}`);
      if (input) data[f] = input.value;
    });

    if (!data.type || !data.clientId || !data.montant) {
      Toast.warning('Validation', 'Type, client et montant sont obligatoires');
      return;
    }

    data.bienId = parseInt(data.bienId) || null;
    data.clientId = parseInt(data.clientId);
    data.agentId = parseInt(data.agentId) || null;
    data.montant = parseFloat(data.montant);
    data.caution = parseFloat(data.caution) || 0;
    if (!data.numero) data.numero = Utils.generateRef('CONT');

    try {
      if (this.editingId) {
        await DB.update('contrats', { ...data, id: this.editingId });
        Toast.success('Modifié', 'Contrat mis à jour');
      } else {
        await DB.add('contrats', data);
        Toast.success('Créé', 'Contrat enregistré');
        await this.addNotification(`Contrat ${data.numero}`, `Nouveau contrat ${data.type} créé`);
      }
      Modal.close('modal-contrat');
      await this.loadContrats();
    } catch(e) {
      Toast.error('Erreur', 'Impossible de sauvegarder');
    }
  },

  async deleteContrat(id) {
    Modal.confirm('Supprimer le contrat', 'Voulez-vous vraiment supprimer ce contrat ?', async () => {
      await DB.delete('contrats', id);
      Toast.success('Supprimé', 'Contrat supprimé');
      await this.loadContrats();
    });
  },

  async addNotification(titre, message) {
    await DB.add('notifications', { titre, message, type: 'success', lu: false, date: new Date().toISOString() });
  },

  async generatePDF(id) {
    const contrat = await DB.get('contrats', id);
    if (!contrat) return;

    const clientName = this.getClientName(contrat.clientId);
    const bienTitre = this.getBienTitre(contrat.bienId);

    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();

      // Header
      doc.setFillColor(26, 58, 92);
      doc.rect(0, 0, pageW, 35, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont(undefined, 'bold');
      doc.text('MALILINK', 15, 15);
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      doc.text('AUTO-LUBUMBASHI', 15, 22);
      doc.text('Lubumbashi, République Démocratique du Congo', 15, 28);

      // Contract type banner
      doc.setFillColor(37, 99, 168);
      doc.rect(0, 35, pageW, 12, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text(`CONTRAT DE ${contrat.type.toUpperCase()}`, pageW / 2, 43, { align: 'center' });

      // Contract number
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(10);
      doc.text(`N° ${contrat.numero}`, pageW / 2, 56, { align: 'center' });

      // Parties
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.text('ENTRE LES SOUSSIGNÉS :', 15, 68);
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      doc.text('AUTO-LUBUMBASHI, représentant le BAILLEUR / VENDEUR, dénommée ci-après "La Société",', 15, 76);
      doc.text(`ET : ${clientName}, ci-après dénommé(e) "Le Client".`, 15, 84);

      // Object
      doc.setFont(undefined, 'bold');
      doc.text('OBJET DU CONTRAT :', 15, 96);
      doc.setFont(undefined, 'normal');
      doc.text(`Bien : ${Utils.truncate(bienTitre, 70)}`, 15, 104);

      // Terms
      doc.setFont(undefined, 'bold');
      doc.text('CONDITIONS :', 15, 116);
      doc.setFont(undefined, 'normal');
      const lines = [
        `Type de contrat : ${contrat.type}`,
        `Montant : ${Utils.formatCurrency(contrat.montant)}`,
        `Périodicité : ${contrat.periodicite || 'N/A'}`,
        `Date de début : ${Utils.formatDate(contrat.dateDebut)}`,
        `Date de fin : ${Utils.formatDate(contrat.dateFin) || 'Indéterminée'}`,
        `Caution : ${Utils.formatCurrency(contrat.caution) || 'Néant'}`,
        `Statut : ${contrat.statut}`
      ];
      lines.forEach((line, i) => doc.text(line, 15, 124 + (i * 8)));

      if (contrat.clausesSpeciales) {
        doc.setFont(undefined, 'bold');
        doc.text('CLAUSES SPÉCIALES :', 15, 185);
        doc.setFont(undefined, 'normal');
        const splitText = doc.splitTextToSize(contrat.clausesSpeciales, pageW - 30);
        doc.text(splitText, 15, 193);
      }

      // Signatures
      const sigY = 230;
      doc.setFont(undefined, 'bold');
      doc.text('SIGNATURES', pageW / 2, sigY, { align: 'center' });
      doc.setFont(undefined, 'normal');
      doc.text('Le Bailleur/Vendeur', 30, sigY + 12);
      doc.text('Le Client', pageW - 80, sigY + 12);
      doc.line(15, sigY + 30, 90, sigY + 30);
      doc.line(pageW - 95, sigY + 30, pageW - 15, sigY + 30);
      doc.text('Signature et Cachet', 30, sigY + 36, { fontSize: 8 });
      doc.text('Signature', pageW - 80, sigY + 36);

      // Footer
      doc.setFillColor(240, 240, 240);
      doc.rect(0, doc.internal.pageSize.getHeight() - 15, pageW, 15, 'F');
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`Généré par MALILINK le ${Utils.formatDate(new Date(), 'datetime')}`, pageW / 2, doc.internal.pageSize.getHeight() - 5, { align: 'center' });

      doc.save(`Contrat_${contrat.numero}.pdf`);
      Toast.success('PDF', 'Contrat PDF téléchargé');
    } else {
      // Fallback print
      this.printContrat(contrat, clientName, bienTitre);
    }
  },

  printContrat(contrat, clientName, bienTitre) {
    const w = window.open('', '_blank');
    w.document.write(`
      <!DOCTYPE html><html><head><title>Contrat ${contrat.numero}</title>
      <style>body{font-family:Arial;padding:20mm;max-width:180mm;margin:0 auto}
      .header{background:#1a3a5c;color:white;padding:15px;margin-bottom:20px;border-radius:4px}
      h1{color:#1a3a5c;font-size:18px}table{width:100%;border-collapse:collapse;margin:12px 0}
      th{background:#1a3a5c;color:white;padding:8px}td{padding:8px;border-bottom:1px solid #eee}
      .sig{display:flex;justify-content:space-between;margin-top:40px}
      .sig-line{width:180px;border-bottom:1px solid #000;padding-top:40px;text-align:center;font-size:11px}</style>
      </head><body>
      <div class="header"><h2>MALILINK - AUTO-LUBUMBASHI</h2><p>Contrat de ${contrat.type}</p></div>
      <h1>N° ${contrat.numero}</h1>
      <p><strong>Client :</strong> ${clientName}</p>
      <p><strong>Bien :</strong> ${bienTitre}</p>
      <table><tr><th>Propriété</th><th>Valeur</th></tr>
      <tr><td>Montant</td><td>${Utils.formatCurrency(contrat.montant)}</td></tr>
      <tr><td>Date début</td><td>${Utils.formatDate(contrat.dateDebut)}</td></tr>
      <tr><td>Date fin</td><td>${Utils.formatDate(contrat.dateFin) || 'Indéterminée'}</td></tr>
      <tr><td>Statut</td><td>${contrat.statut}</td></tr></table>
      <div class="sig"><div class="sig-line">Le Bailleur</div><div class="sig-line">Le Client</div></div>
      </body></html>
    `);
    w.document.close();
    w.print();
  },

  async exportCSV() {
    const data = this.getFiltered();
    const headers = ['Numéro', 'Type', 'Bien', 'Client', 'Montant', 'Date début', 'Date fin', 'Statut'];
    const rows = data.map(c => [c.numero, c.type, this.getBienTitre(c.bienId), this.getClientName(c.clientId), c.montant, c.dateDebut, c.dateFin, c.statut]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c || ''}"`).join(',')).join('\n');
    Utils.downloadFile('\uFEFF' + csv, `contrats_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
    Toast.success('Export', 'CSV téléchargé');
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('contrats-tbody')) Contrats.init();
});
