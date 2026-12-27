/* ============================================
   MALILINK - Module Export (PDF, Excel, CSV)
   ============================================ */

'use strict';

const Export = {

  // ===== EXPORT EXCEL (SheetJS) =====
  async toExcel(storeName, filename, headers, mapper) {
    if (typeof XLSX === 'undefined') {
      Toast.warning('Export', 'SheetJS non disponible, export CSV en cours...');
      return this.toCSV(storeName, filename, headers, mapper);
    }

    try {
      const data = await DB.getAll(storeName);
      const rows = data.map(mapper);
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);

      // Style headers
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let C = range.s.c; C <= range.e.c; ++C) {
        const addr = XLSX.utils.encode_cell({ r: 0, c: C });
        if (!ws[addr]) continue;
        ws[addr].s = {
          fill: { fgColor: { rgb: '1A3A5C' } },
          font: { bold: true, color: { rgb: 'FFFFFF' } },
          alignment: { horizontal: 'center' }
        };
      }

      // Column widths
      ws['!cols'] = headers.map(() => ({ wch: 20 }));

      XLSX.utils.book_append_sheet(wb, ws, storeName);
      XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
      Toast.success('Export Excel', `Fichier ${filename}.xlsx téléchargé`);
    } catch(e) {
      console.error('Excel export error:', e);
      Toast.error('Erreur', 'Impossible de générer le fichier Excel');
    }
  },

  // ===== EXPORT CSV =====
  async toCSV(storeName, filename, headers, mapper) {
    try {
      const data = await DB.getAll(storeName);
      const rows = data.map(mapper);
      const csv = [headers, ...rows]
        .map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(','))
        .join('\n');

      Utils.downloadFile('\uFEFF' + csv, `${filename}_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8');
      Toast.success('Export CSV', `Fichier ${filename}.csv téléchargé`);
    } catch(e) {
      Toast.error('Erreur', 'Impossible de générer le CSV');
    }
  },

  // ===== BIENS EXPORT =====
  async exportBiens(format = 'excel') {
    const headers = ['Référence', 'Titre', 'Catégorie', 'Type', 'Localisation', 'Commune', 'Ville', 'Prix (USD)', 'Surface (m²)', 'Chambres', 'Statut', "Date d'ajout"];
    const mapper = b => [b.reference, b.titre, b.categorie, b.type, b.localisation, b.commune, b.ville, b.prix, b.surface, b.chambres, b.statut, Utils.formatDate(b.dateAjout)];

    if (format === 'pdf') return this.exportBiensPDF();
    if (format === 'excel') return this.toExcel('biens', 'biens', headers, mapper);
    return this.toCSV('biens', 'biens', headers, mapper);
  },

  async exportBiensPDF() {
    const biens = await DB.getAll('biens');
    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF('l', 'mm', 'a4');
      const pageW = doc.internal.pageSize.getWidth();

      this.addPDFHeader(doc, pageW, 'LISTE DES BIENS IMMOBILIERS');

      const headers = [['Référence', 'Titre', 'Catégorie', 'Type', 'Prix', 'Statut']];
      const rows = biens.map(b => [b.reference || '', Utils.truncate(b.titre || '', 30), b.categorie || '', b.type || '', Utils.formatCurrency(b.prix), b.statut || '']);

      if (typeof doc.autoTable === 'function') {
        doc.autoTable({
          head: headers,
          body: rows,
          startY: 45,
          headStyles: { fillColor: [26, 58, 92], textColor: 255, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          margin: { left: 10, right: 10 },
          styles: { fontSize: 9, cellPadding: 4 }
        });
      } else {
        let y = 50;
        rows.forEach(r => {
          doc.setFontSize(9);
          doc.text(r.join(' | '), 10, y);
          y += 8;
        });
      }

      this.addPDFFooter(doc);
      doc.save(`biens_${new Date().toISOString().split('T')[0]}.pdf`);
      Toast.success('PDF', 'Fichier PDF des biens téléchargé');
    } else {
      Toast.warning('PDF', 'jsPDF non disponible, utilisez l\'export Excel ou CSV');
    }
  },

  // ===== CLIENTS EXPORT =====
  async exportClients(format = 'excel') {
    const headers = ['Nom', 'Postnom', 'Prénom', 'Téléphone', 'Email', 'Adresse', 'Profession', 'Type', 'Statut', 'Date création'];
    const mapper = c => [c.nom, c.postnom, c.prenom, c.telephone, c.email, c.adresse, c.profession, c.type, c.statut, Utils.formatDate(c.dateCreation)];

    if (format === 'pdf') return this.exportClientsPDF();
    if (format === 'excel') return this.toExcel('clients', 'clients', headers, mapper);
    return this.toCSV('clients', 'clients', headers, mapper);
  },

  async exportClientsPDF() {
    const clients = await DB.getAll('clients');
    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();

      this.addPDFHeader(doc, pageW, 'LISTE DES CLIENTS');

      let y = 50;
      clients.forEach((c, i) => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        doc.rect(10, y - 4, pageW - 20, 10, 'F');
        doc.setFontSize(9);
        doc.setTextColor(0);
        doc.text(`${c.nom} ${c.prenom}`, 12, y + 2);
        doc.text(c.telephone || '—', 70, y + 2);
        doc.text(c.type || '—', 120, y + 2);
        doc.text(c.statut || '—', 155, y + 2);
        y += 10;
      });

      this.addPDFFooter(doc);
      doc.save(`clients_${new Date().toISOString().split('T')[0]}.pdf`);
      Toast.success('PDF', 'Liste clients téléchargée');
    } else {
      Toast.warning('PDF', 'jsPDF non disponible');
    }
  },

  // ===== PAIEMENTS EXPORT =====
  async exportPaiements(format = 'excel') {
    const clients = await DB.getAll('clients');
    const contrats = await DB.getAll('contrats');

    const getClientName = id => { const c = clients.find(x => x.id === id); return c ? `${c.prenom} ${c.nom}` : '—'; };

    const headers = ['Référence', 'Client', 'Contrat', 'Type', 'Mode', 'Montant', 'Date', 'Statut'];
    const mapper = p => [p.reference, getClientName(p.clientId), `CONT-${p.contratId}`, p.type, p.mode, p.montant, Utils.formatDate(p.date), p.statut];

    if (format === 'excel') return this.toExcel('paiements', 'paiements', headers, mapper);
    return this.toCSV('paiements', 'paiements', headers, mapper);
  },

  // ===== CONTRATS EXPORT =====
  async exportContrats(format = 'excel') {
    const biens = await DB.getAll('biens');
    const clients = await DB.getAll('clients');

    const getClientName = id => { const c = clients.find(x => x.id === id); return c ? `${c.prenom} ${c.nom}` : '—'; };
    const getBienTitre = id => { const b = biens.find(x => x.id === id); return b ? b.titre : '—'; };

    const headers = ['Numéro', 'Type', 'Bien', 'Client', 'Montant', 'Date début', 'Date fin', 'Statut'];
    const mapper = c => [c.numero, c.type, getBienTitre(c.bienId), getClientName(c.clientId), c.montant, c.dateDebut, c.dateFin, c.statut];

    if (format === 'excel') return this.toExcel('contrats', 'contrats', headers, mapper);
    return this.toCSV('contrats', 'contrats', headers, mapper);
  },

  // ===== RAPPORT COMPLET =====
  async generateRapportComplet(format = 'pdf') {
    const [biens, clients, contrats, paiements] = await Promise.all([
      DB.getAll('biens'), DB.getAll('clients'), DB.getAll('contrats'), DB.getAll('paiements')
    ]);

    const totalRecettes = paiements.filter(p => p.statut === 'Payé').reduce((s, p) => s + (p.montant || 0), 0);
    const biensDisponibles = biens.filter(b => b.statut === 'Disponible').length;
    const contratsActifs = contrats.filter(c => c.statut === 'Actif').length;

    if (format === 'pdf' && (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined')) {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();

      this.addPDFHeader(doc, pageW, 'RAPPORT GÉNÉRAL - AUTO-LUBUMBASHI');

      let y = 50;

      // Summary
      doc.setFontSize(13);
      doc.setFont(undefined, 'bold');
      doc.text('RÉSUMÉ EXÉCUTIF', 15, y); y += 10;

      const summaries = [
        ['Total Biens', biens.length],
        ['Biens Disponibles', biensDisponibles],
        ['Biens Loués', biens.filter(b => b.statut === 'Loué').length],
        ['Biens Vendus', biens.filter(b => b.statut === 'Vendu').length],
        ['Total Clients', clients.length],
        ['Contrats Actifs', contratsActifs],
        ['Total Recettes', Utils.formatCurrency(totalRecettes)]
      ];

      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      summaries.forEach((s, i) => {
        doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        doc.rect(15, y - 4, pageW - 30, 9, 'F');
        doc.text(s[0], 17, y + 1);
        doc.setFont(undefined, 'bold');
        doc.text(String(s[1]), pageW - 40, y + 1);
        doc.setFont(undefined, 'normal');
        y += 9;
      });

      y += 10;
      doc.setFontSize(13);
      doc.setFont(undefined, 'bold');
      doc.text('BIENS PAR CATÉGORIE', 15, y); y += 10;

      const byCategory = Utils.groupBy(biens, 'categorie');
      doc.setFont(undefined, 'normal');
      doc.setFontSize(10);
      Object.entries(byCategory).forEach(([cat, items]) => {
        doc.text(`${cat}: ${items.length} bien(s)`, 17, y);
        y += 8;
      });

      this.addPDFFooter(doc);
      doc.save(`rapport_complet_${new Date().toISOString().split('T')[0]}.pdf`);
      Toast.success('Rapport', 'Rapport PDF généré et téléchargé');
    } else {
      // CSV fallback
      const headers = ['Indicateur', 'Valeur'];
      const rows = [
        ['Total Biens', biens.length],
        ['Biens Disponibles', biensDisponibles],
        ['Total Clients', clients.length],
        ['Contrats Actifs', contratsActifs],
        ['Total Recettes (USD)', totalRecettes]
      ];
      const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
      Utils.downloadFile('\uFEFF' + csv, `rapport_${new Date().toISOString().split('T')[0]}.csv`, 'text/csv');
      Toast.success('Rapport', 'Rapport CSV téléchargé');
    }
  },

  // ===== RECU PAIEMENT PDF =====
  async generateRecuPaiement(paiementId) {
    const paiement = await DB.get('paiements', paiementId);
    if (!paiement) return;

    const clients = await DB.getAll('clients');
    const contrats = await DB.getAll('contrats');
    const biens = await DB.getAll('biens');

    const client = clients.find(c => c.id === paiement.clientId);
    const contrat = contrats.find(c => c.id === paiement.contratId);
    const bien = biens.find(b => b.id === contrat?.bienId);

    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();

      this.addPDFHeader(doc, pageW, 'REÇU DE PAIEMENT');

      let y = 55;
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(`N° REÇU : ${paiement.reference || Utils.generateRef('REC')}`, pageW / 2, y, { align: 'center' });
      y += 12;

      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');

      const infos = [
        ['Client', `${client?.prenom || ''} ${client?.nom || ''}`],
        ['Bien', bien?.titre || contrat?.numero || '—'],
        ['Type de paiement', paiement.type || '—'],
        ['Mode de paiement', paiement.mode || '—'],
        ['Date', Utils.formatDate(paiement.date)],
        ['Statut', paiement.statut]
      ];

      infos.forEach(([label, value]) => {
        doc.text(label + ' :', 20, y);
        doc.setFont(undefined, 'bold');
        doc.text(value, 80, y);
        doc.setFont(undefined, 'normal');
        y += 9;
      });

      y += 8;
      doc.setFillColor(26, 58, 92);
      doc.rect(15, y, pageW - 30, 18, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text(`MONTANT : ${Utils.formatCurrency(paiement.montant)}`, pageW / 2, y + 11, { align: 'center' });

      doc.setTextColor(0, 0, 0);
      y += 30;
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      if (paiement.notes) doc.text(`Note : ${paiement.notes}`, 15, y);

      y += 25;
      doc.text('Signature du Caissier :', 20, y);
      doc.line(20, y + 18, 80, y + 18);
      doc.text('Signature du Client :', pageW - 90, y);
      doc.line(pageW - 90, y + 18, pageW - 20, y + 18);

      this.addPDFFooter(doc);
      doc.save(`recu_${paiement.reference || 'paiement'}.pdf`);
      Toast.success('Reçu', 'Reçu PDF généré');
    } else {
      Toast.warning('PDF', 'Bibliothèque PDF non disponible');
    }
  },

  // ===== RAPPORT MENSUEL =====
  async generateRapportMensuel(mois, annee) {
    const paiements = await DB.getAll('paiements');
    const biens = await DB.getAll('biens');
    const clients = await DB.getAll('clients');
    const contrats = await DB.getAll('contrats');

    const moisPaiements = paiements.filter(p => {
      const d = new Date(p.date);
      return d.getMonth() === mois && d.getFullYear() === annee;
    });

    const moisNom = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'][mois];
    const totalMois = moisPaiements.filter(p => p.statut === 'Payé').reduce((s, p) => s + (p.montant || 0), 0);

    if (typeof window.jspdf !== 'undefined' || typeof jsPDF !== 'undefined') {
      const { jsPDF } = window.jspdf || { jsPDF: window.jsPDF };
      const doc = new jsPDF();
      const pageW = doc.internal.pageSize.getWidth();

      this.addPDFHeader(doc, pageW, `RAPPORT MENSUEL - ${moisNom.toUpperCase()} ${annee}`);

      let y = 50;

      // Résumé mois
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('RÉSUMÉ DU MOIS', 15, y); y += 10;
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');

      doc.text(`Période : ${moisNom} ${annee}`, 15, y); y += 8;
      doc.text(`Paiements reçus : ${moisPaiements.filter(p => p.statut === 'Payé').length}`, 15, y); y += 8;
      doc.text(`Total recettes : ${Utils.formatCurrency(totalMois)}`, 15, y); y += 8;

      y += 10;
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('DÉTAIL DES PAIEMENTS', 15, y); y += 10;

      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');

      // Header
      doc.setFillColor(26, 58, 92);
      doc.rect(15, y - 5, pageW - 30, 8, 'F');
      doc.setTextColor(255, 255, 255);
      ['Référence', 'Type', 'Mode', 'Montant', 'Statut'].forEach((h, i) => {
        doc.text(h, 17 + i * 34, y);
      });
      doc.setTextColor(0, 0, 0);
      y += 8;

      moisPaiements.forEach((p, i) => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        doc.rect(15, y - 4, pageW - 30, 8, 'F');
        doc.text(p.reference || '—', 17, y);
        doc.text(p.type || '—', 51, y);
        doc.text(p.mode || '—', 85, y);
        doc.text(Utils.formatCurrency(p.montant), 119, y);
        doc.text(p.statut || '—', 153, y);
        y += 8;
      });

      this.addPDFFooter(doc);
      doc.save(`rapport_${moisNom}_${annee}.pdf`);
      Toast.success('Rapport', `Rapport de ${moisNom} ${annee} téléchargé`);
    }
  },

  // ===== HELPERS =====
  addPDFHeader(doc, pageW, title) {
    doc.setFillColor(26, 58, 92);
    doc.rect(0, 0, pageW, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text('MALILINK', 15, 12);
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('AUTO-LUBUMBASHI | Lubumbashi, RDC', 15, 20);
    doc.text(Utils.formatDate(new Date(), 'datetime'), pageW - 15, 20, { align: 'right' });

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.text(title, pageW / 2, 40, { align: 'center' });
    doc.line(15, 43, pageW - 15, 43);
  },

  addPDFFooter(doc) {
    const pageH = doc.internal.pageSize.getHeight();
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(240, 240, 240);
    doc.rect(0, pageH - 12, pageW, 12, 'F');
    doc.setFontSize(8);
    doc.setTextColor(100, 100, 100);
    doc.text(`MALILINK © AUTO-LUBUMBASHI | Document généré le ${Utils.formatDate(new Date(), 'datetime')}`, pageW / 2, pageH - 4, { align: 'center' });
  }
};

// Expose global export buttons
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-export]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.export;
      const format = btn.dataset.format || 'excel';
      if (Export[action]) Export[action](format);
    });
  });
});
