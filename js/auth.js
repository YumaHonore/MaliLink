/* ============================================
   MALILINK - Authentication Module
   ============================================ */

'use strict';

const Auth = {
  // Default users
  defaultUsers: [
    { id: 1, email: 'admin@malilink.cd', password: 'admin123', nom: 'Administrateur', prenom: 'MALILINK', role: 'Administrateur', avatar: 'AM' },
    { id: 2, email: 'directeur@malilink.cd', password: 'dir123', nom: 'NGOY', prenom: 'Richard', role: 'Directeur', avatar: 'RN' },
    { id: 3, email: 'gestionnaire@malilink.cd', password: 'gest123', nom: 'KASUMBA', prenom: 'Élise', role: 'Gestionnaire Immobilier', avatar: 'EK' },
    { id: 4, email: 'agent@malilink.cd', password: 'agent123', nom: 'MUTEBA', prenom: 'Christian', role: 'Agent Commercial', avatar: 'CM' },
    { id: 5, email: 'comptable@malilink.cd', password: 'compta123', nom: 'BANZA', prenom: 'Paul', role: 'Comptable', avatar: 'PB' },
    { id: 6, email: 'visiteur@malilink.cd', password: 'visit123', nom: 'VISITEUR', prenom: 'Mode', role: 'Visiteur', avatar: 'VM' }
  ],

  init() {
    this.initLoginForm();
    this.checkExistingSession();
  },

  checkExistingSession() {
    const user = this.getCurrentUser();
    if (user) {
      // Already logged in, redirect to dashboard
      const isLoginPage = window.location.pathname.includes('index.html') ||
        window.location.pathname === '/' ||
        window.location.pathname.endsWith('/');
      if (isLoginPage) {
        window.location.href = 'dashboard.html';
      }
    }
  },

  getCurrentUser() {
    return LS.get('current_user');
  },

  initLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) return;

    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const togglePwd = document.getElementById('toggle-password');
    const loginBtn = document.getElementById('login-btn');

    // Toggle password visibility
    if (togglePwd) {
      togglePwd.addEventListener('click', () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;
        togglePwd.querySelector('i').className = `fas fa-${type === 'password' ? 'eye' : 'eye-slash'}`;
      });
    }

    // Quick fill buttons
    document.querySelectorAll('.demo-login-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const role = btn.dataset.role;
        const user = this.defaultUsers.find(u => u.role === role);
        if (user) {
          emailInput.value = user.email;
          passwordInput.value = user.password;
          // Select role radio
          const radio = document.querySelector(`input[name="role"][value="${role}"]`);
          if (radio) radio.checked = true;
        }
      });
    });

    // Form submit
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.login(emailInput.value, passwordInput.value);
    });

    // Enter key
    [emailInput, passwordInput].forEach(input => {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.login(emailInput.value, passwordInput.value);
        }
      });
    });

    // Pre-fill admin for demo
    if (emailInput) emailInput.value = 'admin@malilink.cd';
    if (passwordInput) passwordInput.value = 'admin123';
  },

  login(email, password) {
    const btn = document.getElementById('login-btn');
    const errorEl = document.getElementById('login-error');

    // Validate
    if (!email || !password) {
      this.showError('Veuillez remplir tous les champs.');
      return;
    }

    if (!this.isValidEmail(email)) {
      this.showError('Adresse email invalide.');
      return;
    }

    // Loading state
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="loader" style="width:18px;height:18px;border-width:2px"></span> Connexion...';
    }

    // Simulate async
    setTimeout(() => {
      // Find user
      const user = this.defaultUsers.find(u =>
        u.email.toLowerCase() === email.toLowerCase() && u.password === password
      );

      if (user) {
        // Get selected role
        const selectedRole = document.querySelector('input[name="role"]:checked')?.value;
        const finalRole = selectedRole || user.role;

        const sessionUser = {
          id: user.id,
          email: user.email,
          nom: user.nom,
          prenom: user.prenom,
          role: finalRole,
          avatar: user.avatar || Utils.getInitials(user.prenom + ' ' + user.nom),
          loginTime: new Date().toISOString()
        };

        LS.set('current_user', sessionUser);
        LS.set('login_time', new Date().toISOString());

        // Success animation
        if (btn) {
          btn.innerHTML = '<i class="fas fa-check"></i> Connexion réussie!';
          btn.style.background = 'linear-gradient(135deg, #22c55e, #16a34a)';
        }

        setTimeout(() => {
          window.location.href = 'dashboard.html';
        }, 800);

      } else {
        this.showError('Email ou mot de passe incorrect.');
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> SE CONNECTER';
        }

        // Shake animation
        document.querySelector('.login-card')?.classList.add('animate-shake');
        setTimeout(() => {
          document.querySelector('.login-card')?.classList.remove('animate-shake');
        }, 600);
      }
    }, 1000);
  },

  showError(msg) {
    const errorEl = document.getElementById('login-error');
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.style.display = 'block';
      setTimeout(() => errorEl.style.display = 'none', 4000);
    }
  },

  logout() {
    Modal.confirm(
      'Déconnexion',
      'Voulez-vous vraiment vous déconnecter ?',
      () => {
        LS.remove('current_user');
        LS.remove('login_time');
        window.location.href = window.location.pathname.includes('/pages/') ? '../index.html' : 'index.html';
      },
      'warning'
    );
  },

  isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  },

  // Update user display in sidebar
  updateUserDisplay() {
    const user = this.getCurrentUser();
    if (!user) return;

    const avatarEls = document.querySelectorAll('.user-avatar');
    const nameEls = document.querySelectorAll('.user-name');
    const roleEls = document.querySelectorAll('.user-role');

    avatarEls.forEach(el => el.textContent = user.avatar || Utils.getInitials(user.prenom + ' ' + user.nom));
    nameEls.forEach(el => el.textContent = `${user.prenom} ${user.nom}`);
    roleEls.forEach(el => el.textContent = user.role);
  }
};

// ===== AUTO-INIT =====
document.addEventListener('DOMContentLoaded', () => {
  Auth.init();
  Auth.updateUserDisplay();

  // Logout button
  document.querySelectorAll('[data-action="logout"]').forEach(btn => {
    btn.addEventListener('click', () => Auth.logout());
  });
});
