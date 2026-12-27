/* ============================================
   MALILINK - Module Notifications
   ============================================ */

'use strict';

const Notifications = {

  async init() {
    await this.loadNotifications();
    this.initEvents();
    this.startAutoCheck();
  },

  async loadNotifications() {
    try {
      const notifs = await DB.getAll('notifications');
      notifs.sort((a, b) => new Date(b.date) - new Date(a.date));
      this._allNotifs = notifs;

      this.renderNotificationPanel(notifs);
      this.updateBadge(notifs.filter(n => !n.lu).length);
    } catch(e) { console.error('loadNotifications error:', e); }
  },

  renderNotificationPanel(notifs) {
    const list = document.getElementById('notif-list');
    if (!list) return;

    if (notifs.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:30px"><i class="fas fa-bell-slash" style="font-size:40px;margin-bottom:12px;opacity:0.3"></i><p>Aucune notification</p></div>';
      return;
    }

    const icons = {
      success: { icon: 'fa-check-circle', bg: 'rgba(34,197,94,0.12)', color: '#22c55e' },
      info: { icon: 'fa-info-circle', bg: 'rgba(59,130,246,0.12)', color: '#3b82f6' },
      warning: { icon: 'fa-exclamation-triangle', bg: 'rgba(245,158,11,0.12)', color: '#f59e0b' },
      danger: { icon: 'fa-times-circle', bg: 'rgba(239,68,68,0.12)', color: '#ef4444' }
    };

    list.innerHTML = notifs.map(n => {
      const ic = icons[n.type] || icons.info;
      return `
        <div class="notif-item ${!n.lu ? 'unread' : ''}" onclick="Notifications.markRead(${n.id})">
          <div class="notif-icon" style="background:${ic.bg};color:${ic.color}">
            <i class="fas ${ic.icon}"></i>
          </div>
          <div class="notif-content">
            <div class="notif-title">${Utils.sanitize(n.titre)}</div>
            <div class="notif-desc">${Utils.sanitize(n.message)}</div>
            <div class="notif-time"><i class="fas fa-clock" style="font-size:10px"></i> ${Utils.formatRelative(n.date)}</div>
          </div>
          ${!n.lu ? '<div class="notif-dot"></div>' : ''}
        </div>
      `;
    }).join('');
  },

  updateBadge(count) {
    const badge = document.querySelector('.notif-badge');
    if (badge) {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
    }
  },

  initEvents() {
    // Toggle panel
    const btn = document.getElementById('notif-btn');
    const panel = document.getElementById('notif-panel');

    if (btn && panel) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        panel.classList.toggle('open');
      });

      // Close on outside click
      document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && e.target !== btn) {
          panel.classList.remove('open');
        }
      });
    }

    // Mark all read
    document.getElementById('mark-all-read')?.addEventListener('click', () => this.markAllRead());

    // Clear all
    document.getElementById('clear-all-notifs')?.addEventListener('click', () => this.clearAll());
  },

  async markRead(id) {
    try {
      const notif = await DB.get('notifications', id);
      if (notif && !notif.lu) {
        await DB.update('notifications', { ...notif, lu: true });
        await this.loadNotifications();
      }
    } catch(e) { /* ignore */ }
  },

  async markAllRead() {
    try {
      const notifs = await DB.getAll('notifications');
      for (const n of notifs) {
        if (!n.lu) await DB.update('notifications', { ...n, lu: true });
      }
      await this.loadNotifications();
      Toast.success('Notifications', 'Toutes les notifications marquées comme lues');
    } catch(e) { console.error(e); }
  },

  async clearAll() {
    Modal.confirm('Effacer les notifications', 'Voulez-vous effacer toutes les notifications ?', async () => {
      await DB.clear('notifications');
      await this.loadNotifications();
      Toast.info('Notifications', 'Notifications effacées');
    }, 'warning');
  },

  async add(titre, message, type = 'info') {
    try {
      await DB.add('notifications', {
        titre, message, type,
        lu: false,
        date: new Date().toISOString()
      });
      await this.loadNotifications();

      // Show toast
      Toast[type === 'success' ? 'success' : type === 'danger' ? 'error' : type === 'warning' ? 'warning' : 'info'](titre, message);
    } catch(e) { console.error(e); }
  },

  async checkExpiringContracts() {
    try {
      const contrats = await DB.getAll('contrats');
      const today = new Date();

      for (const c of contrats) {
        if (c.statut !== 'Actif' || !c.dateFin) continue;
        const fin = new Date(c.dateFin);
        const diff = Math.round((fin - today) / (1000 * 60 * 60 * 24));

        if (diff === 30) {
          await this.add('Contrat expirant dans 30 jours', `Le contrat ${c.numero} expire le ${Utils.formatDate(c.dateFin)}`, 'warning');
        } else if (diff === 7) {
          await this.add('Contrat expirant dans 7 jours', `Le contrat ${c.numero} expire le ${Utils.formatDate(c.dateFin)}`, 'danger');
        }
      }
    } catch(e) { /* ignore */ }
  },

  startAutoCheck() {
    // Check every 5 minutes
    setInterval(() => this.checkExpiringContracts(), 5 * 60 * 1000);
    // First check after 10 seconds
    setTimeout(() => this.checkExpiringContracts(), 10000);
  }
};

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('notif-btn') || document.getElementById('notif-list')) {
    Notifications.init();
  }
});
