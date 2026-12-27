/* ============================================
   MALILINK - Dashboard Module
   ============================================ */

'use strict';

const Dashboard = {
  charts: {},

  async init() {
    await this.loadStats();
    await this.loadRecentActivity();
    await this.loadVisitesAujourdhui();
    this.initCharts();
    this.initCalendar();
    this.updateWelcome();
    this.startAutoRefresh();
  },

  updateWelcome() {
    const user = LS.get('current_user');
    if (!user) return;

    const greeting = this.getGreeting();
    const el = document.getElementById('welcome-greeting');
    const roleEl = document.getElementById('welcome-role');
    if (el) el.textContent = `${greeting}, ${user.prenom} !`;
    if (roleEl) roleEl.textContent = user.role;
  },

  getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Bonjour';
    if (h < 18) return 'Bon après-midi';
    return 'Bonsoir';
  },

  async loadStats() {
    try {
      const [biens, clients, contrats, paiements, visites, agents] = await Promise.all([
        DB.getAll('biens'),
        DB.getAll('clients'),
        DB.getAll('contrats'),
        DB.getAll('paiements'),
        DB.getAll('visites'),
        DB.getAll('agents')
      ]);

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      // Stats calculation
      const totalBiens = biens.length;
      const biensDisponibles = biens.filter(b => b.statut === 'Disponible').length;
      const biensLoues = biens.filter(b => b.statut === 'Loué').length;
      const biensVendus = biens.filter(b => b.statut === 'Vendu').length;

      const contratsActifs = contrats.filter(c => c.statut === 'Actif').length;

      const paiementsMois = paiements.filter(p => {
        const d = new Date(p.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear && p.statut === 'Payé';
      });
      const recettesMois = paiementsMois.reduce((sum, p) => sum + (p.montant || 0), 0);

      const paiementsAnnee = paiements.filter(p => {
        const d = new Date(p.date);
        return d.getFullYear() === currentYear && p.statut === 'Payé';
      });
      const recettesAnnee = paiementsAnnee.reduce((sum, p) => sum + (p.montant || 0), 0);

      const vehicules = biens.filter(b => b.categorie === 'Véhicule');
      const vehiculesDisponibles = vehicules.filter(b => b.statut === 'Disponible').length;

      const visitesAujourdhui = visites.filter(v => v.date === now.toISOString().split('T')[0]);

      // Update DOM
      this.updateStatCard('stat-total-biens', totalBiens);
      this.updateStatCard('stat-biens-disponibles', biensDisponibles);
      this.updateStatCard('stat-biens-loues', biensLoues);
      this.updateStatCard('stat-biens-vendus', biensVendus);
      this.updateStatCard('stat-contrats-actifs', contratsActifs);
      this.updateStatCard('stat-recettes-mois', recettesMois, true);
      this.updateStatCard('stat-recettes-annee', recettesAnnee, true);
      this.updateStatCard('stat-clients', clients.length);
      this.updateStatCard('stat-vehicules', vehiculesDisponibles);
      this.updateStatCard('stat-visites', visitesAujourdhui.length);

      // Progress bars
      const pct = totalBiens > 0 ? Math.round((biensDisponibles / totalBiens) * 100) : 0;
      const progBar = document.getElementById('progress-disponibles');
      if (progBar) progBar.style.width = pct + '%';

      // Store for charts
      this._stats = { biens, clients, contrats, paiements, visites, agents };

    } catch(e) {
      console.error('Dashboard loadStats error:', e);
    }
  },

  updateStatCard(id, value, isCurrency = false) {
    const el = document.getElementById(id);
    if (!el) return;
    if (isCurrency) {
      el.dataset.value = value;
      Utils.animateNumber(el, value);
      el.textContent = Utils.formatCurrency(value);
    } else {
      el.dataset.value = value;
      Utils.animateNumber(el, value);
    }
  },

  async loadRecentActivity() {
    try {
      const [contrats, paiements, visites] = await Promise.all([
        DB.getAll('contrats'),
        DB.getAll('paiements'),
        DB.getAll('visites')
      ]);

      const clients = await DB.getAll('clients');
      const biens = await DB.getAll('biens');

      const activities = [];

      // Recent contrats
      contrats.slice(-3).forEach(c => {
        const client = clients.find(cl => cl.id === c.clientId);
        const bien = biens.find(b => b.id === c.bienId);
        activities.push({
          type: 'contrat',
          icon: 'fa-file-contract',
          color: 'bg-blue',
          title: `Contrat ${c.numero}`,
          desc: `${c.type} - ${bien?.titre || 'Bien'} avec ${client?.nom || 'Client'}`,
          date: c.createdAt || c.dateDebut,
          bgColor: 'rgba(37,99,168,0.12)',
          iconColor: '#2563a8'
        });
      });

      // Recent paiements
      paiements.slice(-3).forEach(p => {
        const client = clients.find(cl => cl.id === p.clientId);
        activities.push({
          type: 'paiement',
          icon: 'fa-money-bill-wave',
          title: `Paiement reçu`,
          desc: `${Utils.formatCurrency(p.montant)} - ${client?.nom || 'Client'} (${p.mode})`,
          date: p.date,
          bgColor: 'rgba(34,197,94,0.12)',
          iconColor: '#22c55e'
        });
      });

      // Recent visites
      visites.slice(-2).forEach(v => {
        const client = clients.find(cl => cl.id === v.clientId);
        const bien = biens.find(b => b.id === v.bienId);
        activities.push({
          type: 'visite',
          icon: 'fa-calendar-check',
          title: `Visite ${v.statut === 'Planifiée' ? 'planifiée' : 'effectuée'}`,
          desc: `${bien?.titre || 'Bien'} - ${client?.prenom || ''} ${client?.nom || ''}`,
          date: v.date,
          bgColor: 'rgba(245,158,11,0.12)',
          iconColor: '#f59e0b'
        });
      });

      // Sort by date
      activities.sort((a, b) => new Date(b.date) - new Date(a.date));

      const container = document.getElementById('activity-feed');
      if (!container) return;

      container.innerHTML = activities.slice(0, 8).map(a => `
        <div class="activity-item">
          <div class="activity-icon" style="background:${a.bgColor}; color:${a.iconColor}">
            <i class="fas ${a.icon}"></i>
          </div>
          <div class="activity-text">
            <strong>${Utils.sanitize(a.title)}</strong>
            <p>${Utils.sanitize(a.desc)}</p>
          </div>
          <div class="activity-time">${Utils.formatRelative(a.date)}</div>
        </div>
      `).join('') || '<div class="empty-state" style="padding:20px"><p>Aucune activité récente</p></div>';

    } catch(e) {
      console.error('loadRecentActivity error:', e);
    }
  },

  async loadVisitesAujourdhui() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const visites = await DB.getAll('visites');
      const biens = await DB.getAll('biens');
      const clients = await DB.getAll('clients');

      const todayVisites = visites.filter(v => v.date === today);
      const container = document.getElementById('visites-today');
      if (!container) return;

      if (todayVisites.length === 0) {
        container.innerHTML = '<div class="empty-state" style="padding:20px"><i class="fas fa-calendar-times" style="font-size:32px;margin-bottom:8px;opacity:0.3"></i><p>Aucune visite aujourd\'hui</p></div>';
        return;
      }

      container.innerHTML = todayVisites.map(v => {
        const bien = biens.find(b => b.id === v.bienId);
        const client = clients.find(c => c.id === v.clientId);
        return `
          <div class="d-flex align-center gap-12" style="padding:10px 0;border-bottom:1px solid var(--gray-100)">
            <div style="background:rgba(37,99,168,0.1);color:var(--primary-light);width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center">
              <i class="fas fa-home"></i>
            </div>
            <div style="flex:1">
              <div style="font-size:13.5px;font-weight:600">${Utils.sanitize(bien?.titre || 'Bien')}</div>
              <div style="font-size:12px;color:var(--gray-500)">${Utils.sanitize(client?.prenom || '')} ${Utils.sanitize(client?.nom || '')} • ${v.heure}</div>
            </div>
            <span class="badge badge-${v.statut === 'Planifiée' ? 'warning' : 'success'}">${v.statut}</span>
          </div>
        `;
      }).join('');

    } catch(e) { console.error('loadVisitesAujourdhui error:', e); }
  },

  initCharts() {
    if (typeof Chart === 'undefined') {
      console.warn('Chart.js not loaded');
      return;
    }

    Chart.defaults.font.family = "'Segoe UI', system-ui, sans-serif";
    Chart.defaults.color = '#64748b';

    this.initBiensParCategorie();
    this.initEvolutionMensuelle();
    this.initStatutsChart();
    this.initRecettesChart();
    this.initComparaisonChart();
  },

  initBiensParCategorie() {
    const ctx = document.getElementById('chart-categories');
    if (!ctx || !this._stats) return;

    const biens = this._stats.biens;
    const grouped = Utils.groupBy(biens, 'categorie');
    const labels = Object.keys(grouped);
    const data = labels.map(k => grouped[k].length);

    const colors = labels.map(l => Utils.getCategoryColor(l));

    this.charts.categories = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: 'white',
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 12, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              label: (c) => ` ${c.label}: ${c.raw} biens`
            }
          }
        },
        cutout: '65%'
      }
    });
  },

  initEvolutionMensuelle() {
    const ctx = document.getElementById('chart-evolution');
    if (!ctx) return;

    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
    const currentMonth = new Date().getMonth();
    const displayMonths = months.slice(0, currentMonth + 1);

    const recettes = displayMonths.map((_, i) => {
      if (!this._stats) return 0;
      return this._stats.paiements
        .filter(p => new Date(p.date).getMonth() === i && p.statut === 'Payé')
        .reduce((sum, p) => sum + (p.montant || 0), 0);
    });

    const contrats = displayMonths.map((_, i) => {
      if (!this._stats) return 0;
      return this._stats.contrats.filter(c => new Date(c.dateDebut).getMonth() === i).length;
    });

    this.charts.evolution = new Chart(ctx, {
      type: 'line',
      data: {
        labels: displayMonths,
        datasets: [
          {
            label: 'Recettes ($)',
            data: recettes,
            borderColor: '#2563a8',
            backgroundColor: 'rgba(37,99,168,0.08)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#2563a8',
            pointRadius: 4,
            yAxisID: 'y'
          },
          {
            label: 'Contrats',
            data: contrats,
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34,197,94,0.08)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: '#22c55e',
            pointRadius: 4,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'top' } },
        scales: {
          y: {
            type: 'linear',
            display: true,
            position: 'left',
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { callback: v => Utils.formatCurrency(v) }
          },
          y1: {
            type: 'linear',
            display: true,
            position: 'right',
            grid: { drawOnChartArea: false },
            ticks: { stepSize: 1 }
          }
        }
      }
    });
  },

  initStatutsChart() {
    const ctx = document.getElementById('chart-statuts');
    if (!ctx || !this._stats) return;

    const biens = this._stats.biens;
    const statuts = ['Disponible', 'Loué', 'Vendu', 'Réservé'];
    const colors = ['#22c55e', '#f59e0b', '#2563a8', '#8b5cf6'];
    const data = statuts.map(s => biens.filter(b => b.statut === s).length);

    this.charts.statuts = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: statuts,
        datasets: [{
          data,
          backgroundColor: colors,
          borderRadius: 8,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { stepSize: 1 }
          },
          x: { grid: { display: false } }
        }
      }
    });
  },

  initRecettesChart() {
    const ctx = document.getElementById('chart-recettes');
    if (!ctx || !this._stats) return;

    const types = ['Loyer', 'Acompte', 'Caution', 'Vente'];
    const colors = ['#2563a8', '#22c55e', '#f59e0b', '#8b5cf6'];
    const data = types.map(t =>
      this._stats.paiements
        .filter(p => p.type === t && p.statut === 'Payé')
        .reduce((sum, p) => sum + (p.montant || 0), 0)
    );

    this.charts.recettes = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: types,
        datasets: [{
          data,
          backgroundColor: colors,
          borderWidth: 2,
          borderColor: 'white'
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: 'right', labels: { padding: 10, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (c) => ` ${c.label}: ${Utils.formatCurrency(c.raw)}`
            }
          }
        }
      }
    });
  },

  initComparaisonChart() {
    const ctx = document.getElementById('chart-comparaison');
    if (!ctx || !this._stats) return;

    const biens = this._stats.biens;
    const immobilier = biens.filter(b => ['Appartement','Maison','Immeuble','Bureau','Magasin','Entrepôt','Parcelle','Terrain'].includes(b.categorie));
    const vehicules = biens.filter(b => b.categorie === 'Véhicule');

    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun'];

    this.charts.comparaison = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: months,
        datasets: [
          {
            label: 'Immobilier',
            data: months.map((_, i) => immobilier.filter(b => new Date(b.dateAjout).getMonth() === i).length),
            backgroundColor: 'rgba(37,99,168,0.8)',
            borderRadius: 6,
            borderSkipped: false
          },
          {
            label: 'Véhicules',
            data: months.map((_, i) => vehicules.filter(b => new Date(b.dateAjout).getMonth() === i).length),
            backgroundColor: 'rgba(239,68,68,0.8)',
            borderRadius: 6,
            borderSkipped: false
          }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: 'top' } },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { stepSize: 1 }
          },
          x: { grid: { display: false } }
        }
      }
    });
  },

  initCalendar() {
    const container = document.getElementById('mini-calendar');
    if (!container) return;

    let currentDate = new Date();
    this.renderCalendar(container, currentDate);

    document.getElementById('cal-prev')?.addEventListener('click', () => {
      currentDate.setMonth(currentDate.getMonth() - 1);
      this.renderCalendar(container, currentDate);
    });

    document.getElementById('cal-next')?.addEventListener('click', () => {
      currentDate.setMonth(currentDate.getMonth() + 1);
      this.renderCalendar(container, currentDate);
    });
  },

  async renderCalendar(container, date) {
    const visites = await DB.getAll('visites');
    const visiteDates = visites.map(v => v.date);

    const year = date.getFullYear();
    const month = date.getMonth();
    const today = new Date();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const monthNames = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    const dayNames = ['Di','Lu','Ma','Me','Je','Ve','Sa'];

    let html = `
      <div class="calendar-header">
        <button class="calendar-nav" id="cal-prev"><i class="fas fa-chevron-left"></i></button>
        <strong style="font-size:14px;color:var(--gray-800)">${monthNames[month]} ${year}</strong>
        <button class="calendar-nav" id="cal-next"><i class="fas fa-chevron-right"></i></button>
      </div>
      <div class="calendar-grid">
        ${dayNames.map(d => `<div class="calendar-day-name">${d}</div>`).join('')}
    `;

    // Empty cells
    for (let i = 0; i < firstDay; i++) {
      html += `<div class="calendar-day other-month"></div>`;
    }

    // Days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
      const hasEvent = visiteDates.includes(dateStr);

      html += `<div class="calendar-day${isToday ? ' today' : ''}${hasEvent ? ' has-event' : ''}">${d}</div>`;
    }

    html += '</div>';
    container.innerHTML = html;

    // Re-attach nav listeners
    document.getElementById('cal-prev')?.addEventListener('click', () => {
      date.setMonth(date.getMonth() - 1);
      this.renderCalendar(container, new Date(date));
    });
    document.getElementById('cal-next')?.addEventListener('click', () => {
      date.setMonth(date.getMonth() + 1);
      this.renderCalendar(container, new Date(date));
    });
  },

  startAutoRefresh() {
    setInterval(async () => {
      await this.loadStats();
    }, 60000); // refresh every minute
  }
};

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  if (document.querySelector('.dashboard-content')) {
    await Dashboard.init();
  }
});
