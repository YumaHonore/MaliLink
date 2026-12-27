/* ============================================
   MALILINK - Module Upload & Documents
   ============================================ */

'use strict';

const Documents = {
  currentPage: 1,
  itemsPerPage: 12,
  filters: { search: '', type: '' },

  async init() {
    await this.loadDocuments();
    this.initEvents();
  },

  async loadDocuments() {
    try {
      this._allDocs = await DB.getAll('documents');
      this.render();
    } catch(e) { console.error('loadDocuments error:', e); }
  },

  getFiltered() {
    let data = [...(this._allDocs || [])];
    if (this.filters.search) {
      const q = this.filters.search.toLowerCase();
      data = data.filter(d => d.nom && d.nom.toLowerCase().includes(q));
    }
    if (this.filters.type) data = data.filter(d => d.type === this.filters.type);
    return data;
  },

  render() {
    const filtered = this.getFiltered();
    const total = filtered.length;
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const page = filtered.slice(start, start + this.itemsPerPage);
    this.renderGrid(page);
    const countEl = document.getElementById('docs-count');
    if (countEl) countEl.textContent = total;
  },

  renderGrid(docs) {
    const container = document.getElementById('docs-grid');
    if (!container) return;

    if (docs.length === 0) {
      container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><i class="fas fa-folder-open" style="font-size:48px;margin-bottom:12px;opacity:0.3"></i><h3>Aucun document</h3><p>Uploadez vos premiers documents</p></div>`;
      return;
    }

    container.innerHTML = docs.map(d => `
      <div class="card" style="cursor:pointer;transition:all 0.3s" onmouseover="this.style.transform='translateY(-3px)'" onmouseout="this.style.transform=''" >
        <div class="card-body" style="text-align:center;padding:20px">
          <div style="font-size:40px;margin-bottom:10px">${this.getFileIcon(d.type || d.extension)}</div>
          <div style="font-size:13px;font-weight:600;color:var(--gray-800);word-break:break-word">${Utils.sanitize(Utils.truncate(d.nom || '', 25))}</div>
          <div style="font-size:11px;color:var(--gray-400);margin-top:4px">${d.taille ? Utils.formatFileSize(d.taille) : ''}</div>
          <div style="font-size:11px;color:var(--gray-400)">${Utils.formatDate(d.dateUpload)}</div>
          <div style="display:flex;gap:6px;justify-content:center;margin-top:12px">
            ${d.data ? `<button class="btn btn-sm btn-info" onclick="Documents.preview(${d.id})"><i class="fas fa-eye"></i></button>` : ''}
            <button class="btn btn-sm btn-success" onclick="Documents.download(${d.id})"><i class="fas fa-download"></i></button>
            <button class="btn btn-sm btn-danger" onclick="Documents.deleteDoc(${d.id})"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      </div>
    `).join('');
  },

  getFileIcon(type) {
    if (!type) return '📄';
    const t = type.toLowerCase();
    if (t.includes('pdf')) return '📋';
    if (t.includes('word') || t.includes('doc')) return '📝';
    if (t.includes('excel') || t.includes('xls') || t.includes('sheet')) return '📊';
    if (t.includes('image') || t.includes('jpg') || t.includes('png') || t.includes('jpeg')) return '🖼️';
    if (t.includes('zip') || t.includes('rar')) return '📦';
    return '📄';
  },

  initEvents() {
    const searchInput = document.getElementById('doc-search');
    if (searchInput) {
      const debouncedSearch = Utils.debounce(() => {
        this.filters.search = searchInput.value;
        this.render();
      }, 300);
      searchInput.addEventListener('input', debouncedSearch);
    }

    // Drop zone
    const dropZone = document.getElementById('upload-drop-zone');
    const fileInput = document.getElementById('doc-file-input');

    if (dropZone) {
      dropZone.addEventListener('click', () => fileInput?.click());
      dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
      dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        this.processFiles(Array.from(e.dataTransfer.files));
      });
    }

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        this.processFiles(Array.from(e.target.files));
        fileInput.value = '';
      });
    }
  },

  async processFiles(files) {
    for (const file of files) {
      await this.uploadFile(file);
    }
  },

  async uploadFile(file) {
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_SIZE) {
      Toast.warning('Fichier trop volumineux', `${file.name} dépasse 10MB`);
      return;
    }

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const doc = {
          nom: file.name,
          type: file.type,
          extension: file.name.split('.').pop().toLowerCase(),
          taille: file.size,
          data: e.target.result,
          dateUpload: new Date().toISOString()
        };

        await DB.add('documents', doc);
        await this.loadDocuments();
        Toast.success('Upload', `${file.name} uploadé avec succès`);
      };
      reader.readAsDataURL(file);
    } catch(e) {
      Toast.error('Erreur', `Impossible d'uploader ${file.name}`);
    }
  },

  async preview(id) {
    const doc = await DB.get('documents', id);
    if (!doc || !doc.data) return;

    const type = (doc.type || '').toLowerCase();
    if (type.startsWith('image/')) {
      const w = window.open('', '_blank');
      w.document.write(`<html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;min-height:100vh"><img src="${doc.data}" style="max-width:100%;max-height:100vh"></body></html>`);
    } else if (type === 'application/pdf') {
      const w = window.open('', '_blank');
      w.document.write(`<html><body style="margin:0"><embed src="${doc.data}" type="application/pdf" width="100%" height="100%"></body></html>`);
    } else {
      Toast.info('Aperçu', 'Aperçu non disponible pour ce type de fichier. Téléchargez-le.');
    }
  },

  async download(id) {
    const doc = await DB.get('documents', id);
    if (!doc || !doc.data) return;

    const a = document.createElement('a');
    a.href = doc.data;
    a.download = doc.nom;
    a.click();
    Toast.success('Téléchargement', `${doc.nom} téléchargé`);
  },

  async deleteDoc(id) {
    Modal.confirm('Supprimer', 'Voulez-vous supprimer ce document ?', async () => {
      await DB.delete('documents', id);
      await this.loadDocuments();
      Toast.success('Supprimé', 'Document supprimé');
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('docs-grid')) Documents.init();
});
