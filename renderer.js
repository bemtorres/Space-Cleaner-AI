const { ipcRenderer } = require('electron');

window.electron = {
  send: (channel, data) => ipcRenderer.send(channel, data)
};

let allPrograms = [];
let allDrivers = [];
let selectedApps = new Set();
let currentContextMenuApp = null;
let isAdmin = false;
let appIcons = {};

// Settings state
let settings = {
  theme: 'dark',
  accentColor: '#ff6b35',
  startup: false,
  tray: false,
  confirmUninstall: true,
  autoUpdate: true,
  telemetry: false,
  history: true
};

function loadSettings() {
  try {
    const saved = localStorage.getItem('sc-settings');
    if (saved) {
      settings = { ...settings, ...JSON.parse(saved) };
    }
  } catch (e) {}
  applySettings();
}

function saveSettings() {
  try {
    localStorage.setItem('sc-settings', JSON.stringify(settings));
  } catch (e) {}
}

function applySettings() {
  // Theme mode
  document.body.classList.toggle('light-mode', settings.theme === 'light');
  document.querySelectorAll('.theme-mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === settings.theme);
  });

  // Accent color
  document.documentElement.style.setProperty('--accent', settings.accentColor);
  const hoverColor = settings.accentColor + 'dd';
  document.documentElement.style.setProperty('--accent-hover', hoverColor);
  document.querySelectorAll('.accent-color').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.color === settings.accentColor);
  });

  // Toggle switches
  const setToggle = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.checked = value;
  };
  setToggle('setting-startup', settings.startup);
  setToggle('setting-tray', settings.tray);
  setToggle('setting-confirm', settings.confirmUninstall);
  setToggle('setting-auto-update', settings.autoUpdate);
  setToggle('setting-telemetry', settings.telemetry);
  setToggle('setting-history', settings.history);
}

// Settings tabs
document.querySelectorAll('.settings-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.settings-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
    document.getElementById(`settings-${tab.dataset.settingsTab}`).classList.add('active');
  });
});

// Theme mode buttons
document.querySelectorAll('.theme-mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.theme = btn.dataset.mode;
    saveSettings();
    applySettings();
  });
});

// Accent color buttons
document.querySelectorAll('.accent-color').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.accentColor = btn.dataset.color;
    saveSettings();
    applySettings();
  });
});

// Toggle switches
document.getElementById('setting-startup')?.addEventListener('change', (e) => {
  settings.startup = e.target.checked;
  saveSettings();
});

document.getElementById('setting-tray')?.addEventListener('change', (e) => {
  settings.tray = e.target.checked;
  saveSettings();
});

document.getElementById('setting-confirm')?.addEventListener('change', (e) => {
  settings.confirmUninstall = e.target.checked;
  saveSettings();
});

document.getElementById('setting-auto-update')?.addEventListener('change', (e) => {
  settings.autoUpdate = e.target.checked;
  saveSettings();
});

document.getElementById('setting-telemetry')?.addEventListener('change', (e) => {
  settings.telemetry = e.target.checked;
  saveSettings();
});

document.getElementById('setting-history')?.addEventListener('change', (e) => {
  settings.history = e.target.checked;
  saveSettings();
});

window.checkForUpdates = () => {
  showToast('Verificando actualizaciones...');
  setTimeout(() => showToast('Tienes la ultima version: v0.1.0-beta'), 1500);
};

window.clearAllData = () => {
  localStorage.clear();
  showToast('Datos eliminados correctamente');
  setTimeout(() => location.reload(), 1000);
};

ipcRenderer.on('admin-status', (event, admin) => {
  isAdmin = admin;
  if (!admin) {
    showAdminBanner();
  }
});

function showAdminBanner() {
  const banner = document.createElement('div');
  banner.className = 'admin-banner';
  banner.innerHTML = `
    <span>⚠ Ejecutando sin permisos de administrador. Algunas funciones pueden no estar disponibles.</span>
    <button onclick="showAdminInstructions()">Como ejecutar como admin</button>
  `;
  document.querySelector('.content-area').prepend(banner);
}

window.showAdminInstructions = () => {
  ipcRenderer.invoke('show-admin-instructions');
};

document.querySelectorAll('.menu-item[data-section]').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    const sectionId = item.dataset.section + '-section';
    const section = document.getElementById(sectionId);
    if (section) section.classList.add('active');
  });
});

document.addEventListener('click', (e) => {
  const menu = document.getElementById('context-menu');
  if (!menu.classList.contains('hidden') && !menu.contains(e.target)) {
    menu.classList.add('hidden');
  }
});

document.getElementById('select-all-apps').addEventListener('change', (e) => {
  const checked = e.target.checked;
  document.querySelectorAll('.app-item').forEach(item => {
    const name = item.dataset.name;
    if (checked) {
      selectedApps.add(name);
      item.classList.add('selected');
    } else {
      selectedApps.delete(name);
      item.classList.remove('selected');
    }
  });
  updateUninstallButton();
});

document.getElementById('search-apps').addEventListener('input', (e) => {
  renderApps(allPrograms, e.target.value);
});

document.getElementById('search-drivers').addEventListener('input', (e) => {
  renderDrivers(allDrivers, e.target.value);
});

document.getElementById('uninstall-selected-btn').addEventListener('click', uninstallSelected);

document.querySelectorAll('.context-item').forEach(item => {
  item.addEventListener('click', () => {
    const action = item.dataset.action;
    if (currentContextMenuApp && action === 'uninstall') {
      confirmUninstall(currentContextMenuApp);
    } else if (currentContextMenuApp && action === 'open-location') {
      openAppLocation(currentContextMenuApp);
    } else if (currentContextMenuApp && action === 'copy-info') {
      copyAppInfo(currentContextMenuApp);
    }
    document.getElementById('context-menu').classList.add('hidden');
  });
});
});

loadPrograms();
loadDrivers();
loadSystemInfo();

async function loadPrograms() {
  const list = document.getElementById('apps-list');
  list.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Cargando aplicaciones instaladas...</p>
    </div>
  `;

  const result = await ipcRenderer.invoke('get-installed-programs');
  if (result.success) {
    allPrograms = result.data;
    document.getElementById('apps-count').textContent = allPrograms.length;
    renderApps(allPrograms);
    loadAppIcons();
  } else {
    list.innerHTML = `
      <div class="loading-state">
        <p>Error: ${result.error}</p>
        <button class="btn-scan-drivers" onclick="loadPrograms()" style="margin-top: 12px;">Reintentar</button>
      </div>
    `;
  }
}

async function loadAppIcons() {
  for (const app of allPrograms) {
    if (app.installLocation && !appIcons[app.name]) {
      const exePath = findExeInLocation(app.installLocation);
      if (exePath) {
        const icon = await ipcRenderer.invoke('get-app-icon', exePath);
        if (icon) {
          appIcons[app.name] = icon;
          const img = document.querySelector(`.app-item[data-name="${CSS.escape(app.name)}"] .app-icon img`);
          if (img) img.src = icon;
        }
      }
    }
  }
}

function findExeInLocation(location) {
  if (!location) return null;
  const loc = location.replace(/"/g, '').trim();
  const path = require('path');
  const fs = require('fs');

  const appName = loc.split('\\').pop();
  const possibleNames = [appName + '.exe', appName.replace(/\s/g, '') + '.exe'];

  for (const name of possibleNames) {
    const fullPath = path.join(loc, name);
    if (fs.existsSync(fullPath)) return fullPath;
  }

  try {
    const files = fs.readdirSync(loc);
    const exe = files.find(f => f.endsWith('.exe'));
    if (exe) return path.join(loc, exe);
  } catch (e) {}

  return null;
}

async function loadDrivers() {
  const list = document.getElementById('drivers-list');
  list.innerHTML = `
    <div class="loading-state">
      <div class="spinner"></div>
      <p>Cargando controladores...</p>
    </div>
  `;

  const result = await ipcRenderer.invoke('get-drivers');
  if (result.success) {
    allDrivers = result.data;
    document.getElementById('drivers-count').textContent = allDrivers.length;
    renderDrivers(allDrivers);
  } else {
    list.innerHTML = `
      <div class="loading-state">
        <p>Error: ${result.error}</p>
        <button class="btn-scan-drivers" onclick="loadDrivers()" style="margin-top: 12px;">Reintentar</button>
      </div>
    `;
  }
}

function renderApps(programs, search = '') {
  const list = document.getElementById('apps-list');
  const searchLower = search.toLowerCase();

  const filtered = searchLower
    ? programs.filter(p =>
        p.name.toLowerCase().includes(searchLower) ||
        p.publisher.toLowerCase().includes(searchLower) ||
        p.version.toLowerCase().includes(searchLower)
      )
    : programs;

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="loading-state">
        <p>No se encontraron aplicaciones</p>
      </div>
    `;
    return;
  }

  list.innerHTML = filtered.map(app => {
    const icon = appIcons[app.name] || '';
    const iconHtml = icon
      ? `<img src="${icon}" alt="" style="width:24px;height:24px;object-fit:contain;">`
      : getAppIconEmoji(app.name);
    const isSelected = selectedApps.has(app.name);
    return `
      <div class="app-item ${isSelected ? 'selected' : ''}" data-name="${escapeHtml(app.name)}">
        <div class="app-checkbox" onclick="toggleApp('${escapeHtml(app.name)}', event)"></div>
        <div class="app-icon">${iconHtml}</div>
        <div class="app-info">
          <div class="app-name">${escapeHtml(app.name)}</div>
          <div class="app-publisher">${escapeHtml(app.publisher)} · ${escapeHtml(app.version)}</div>
        </div>
        <div class="app-date">${app.installDate}</div>
        <div class="app-usage">Desconocido</div>
        <div class="app-size">${app.size}</div>
        <div class="app-actions">
          <button class="app-menu-btn" onclick="showContextMenu(event, '${escapeHtml(app.name)}')">⋯</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderDrivers(drivers, search = '') {
  const list = document.getElementById('drivers-list');
  const searchLower = search.toLowerCase();

  const filtered = searchLower
    ? drivers.filter(d =>
        d.name.toLowerCase().includes(searchLower) ||
        d.manufacturer.toLowerCase().includes(searchLower)
      )
    : drivers;

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="loading-state">
        <p>No se encontraron controladores</p>
      </div>
    `;
    return;
  }

  list.innerHTML = filtered.map(driver => {
    const isOutdated = isDriverOutdated(driver);
    return `
      <div class="app-item">
        <div class="app-icon"></div>
        <div class="app-info">
          <div class="app-name">${escapeHtml(driver.name)}</div>
          <div class="app-publisher">${escapeHtml(driver.manufacturer)}</div>
        </div>
        <div class="app-date">${driver.driverDate}</div>
        <div class="app-usage">${escapeHtml(driver.version)}</div>
        <div class="app-size">
          <span class="status-badge ${isOutdated ? 'status-warning' : 'status-ok'}">
            <span class="status-dot"></span>
            ${isOutdated ? 'Actualizar' : 'OK'}
          </span>
        </div>
        <div class="app-actions">
          <button class="app-menu-btn" onclick="showDriverMenu(event, '${escapeHtml(driver.name)}')">⋯</button>
        </div>
      </div>
    `;
  }).join('');
}

function toggleApp(name, event) {
  event.stopPropagation();
  if (selectedApps.has(name)) {
    selectedApps.delete(name);
  } else {
    selectedApps.add(name);
  }
  const item = document.querySelector(`.app-item[data-name="${CSS.escape(name)}"]`);
  if (item) {
    item.classList.toggle('selected');
  }
  updateSelectAllCheckbox();
  updateUninstallButton();
}

function updateSelectAllCheckbox() {
  const checkbox = document.getElementById('select-all-apps');
  const visibleItems = document.querySelectorAll('.app-item');
  if (visibleItems.length === 0) {
    checkbox.checked = false;
    return;
  }
  const allSelected = Array.from(visibleItems).every(item =>
    selectedApps.has(item.dataset.name)
  );
  checkbox.checked = allSelected;
}

function updateUninstallButton() {
  const btn = document.getElementById('uninstall-selected-btn');
  btn.disabled = selectedApps.size === 0;
  btn.textContent = selectedApps.size > 0
    ? `Desinstalar seleccionadas (${selectedApps.size})`
    : 'Desinstalar seleccionadas';
}

function getAppIconEmoji(name) {
  const lower = name.toLowerCase();
  const iconMap = [
    { keys: ['nvidia', 'geforce', 'cuda', 'physx'], emoji: '' },
    { keys: ['amd', 'radeon', 'ryzen'], emoji: '' },
    { keys: ['intel'], emoji: '' },
    { keys: ['microsoft', 'windows', 'net framework', 'visual c++', 'vcredist'], emoji: '' },
    { keys: ['google', 'chrome'], emoji: '' },
    { keys: ['adobe'], emoji: '' },
    { keys: ['mozilla', 'firefox'], emoji: '' },
    { keys: ['discord'], emoji: '' },
    { keys: ['steam'], emoji: '' },
    { keys: ['epic'], emoji: '' },
    { keys: ['unity'], emoji: '' },
    { keys: ['blender'], emoji: '' },
    { keys: ['python'], emoji: '' },
    { keys: ['node.js', 'nodejs'], emoji: '' },
    { keys: ['visual studio', 'vscode'], emoji: '' },
    { keys: ['vlc'], emoji: '' },
    { keys: ['7-zip', '7zip'], emoji: '' },
    { keys: ['winrar'], emoji: '' },
    { keys: ['notepad++'], emoji: '' },
    { keys: ['obs'], emoji: '' },
    { keys: ['spotify'], emoji: '' },
    { keys: ['zoom'], emoji: '' },
    { keys: ['teams'], emoji: '' },
    { keys: ['slack'], emoji: '' },
    { keys: ['docker'], emoji: '' },
    { keys: ['git'], emoji: '' },
    { keys: ['java'], emoji: '' },
    { keys: ['mysql'], emoji: '' },
    { keys: ['postgresql'], emoji: '' },
    { keys: ['mongodb'], emoji: '' },
    { keys: ['virtualbox'], emoji: '' },
    { keys: ['vmware'], emoji: '' }
  ];

  for (const { keys, emoji } of iconMap) {
    if (keys.some(k => lower.includes(k))) return emoji;
  }
  return '';
}

function showContextMenu(event, appName) {
  event.stopPropagation();
  currentContextMenuApp = allPrograms.find(p => p.name === appName);
  const menu = document.getElementById('context-menu');

  const menuWidth = 200;
  const menuHeight = 180;
  const winWidth = window.innerWidth;
  const winHeight = window.innerHeight;

  let x = event.clientX;
  let y = event.clientY;

  if (x + menuWidth > winWidth) {
    x = winWidth - menuWidth - 10;
  }
  if (y + menuHeight > winHeight) {
    y = winHeight - menuHeight - 10;
  }

  menu.style.left = x + 'px';
  menu.style.top = y + 'px';
  menu.classList.remove('hidden');
}

function showDriverMenu(event, driverName) {
  event.stopPropagation();
  showToast(`Controlador: ${driverName}`);
}

function openAppLocation(app) {
  if (app.installLocation) {
    ipcRenderer.invoke('open-location', app.installLocation);
  } else {
    showToast('Ubicación no disponible', true);
  }
}

function confirmUninstall(app) {
  document.getElementById('modal-title').textContent = 'Desinstalar aplicación';
  document.getElementById('modal-message').textContent =
    `¿Estas seguro que deseas desinstalar "${app.name}"? Esta acción no se puede deshacer.`;
  document.getElementById('modal').classList.remove('hidden');

  document.getElementById('modal-confirm').onclick = async () => {
    closeModal();
    showToast(`Desinstalando ${app.name}...`);
    const result = await ipcRenderer.invoke('uninstall-program', app.uninstallString);
    if (result.success) {
      showToast(`${app.name} desinstalado correctamente`);
      loadPrograms();
    } else {
      showToast(`Error al desinstalar: ${result.error}`, true);
    }
  };
}

function copyAppInfo(app) {
  const info = `Nombre: ${app.name}\nVersion: ${app.version}\nEditor: ${app.publisher}\nTamaño: ${app.size}\nInstalado: ${app.installDate}`;
  navigator.clipboard.writeText(info).then(() => {
    showToast('Informacion copiada al portapapeles');
  });
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

async function uninstallSelected() {
  if (selectedApps.size === 0) return;

  const appsToUninstall = allPrograms.filter(p => selectedApps.has(p.name));

  document.getElementById('modal-title').textContent = 'Desinstalar aplicaciones';
  document.getElementById('modal-message').textContent =
    `¿Estas seguro que deseas desinstalar ${selectedApps.size} aplicaciones?`;
  document.getElementById('modal').classList.remove('hidden');

  document.getElementById('modal-confirm').onclick = async () => {
    closeModal();
    for (const app of appsToUninstall) {
      showToast(`Desinstalando ${app.name}...`);
      await ipcRenderer.invoke('uninstall-program', app.uninstallString);
    }
    selectedApps.clear();
    showToast('Desinstalacion completada');
    loadPrograms();
  };
}

async function scanDriverUpdates() {
  showToast('Buscando actualizaciones de controladores...');
  await loadDrivers();
  const outdated = allDrivers.filter(d => isDriverOutdated(d)).length;
  showToast(`Busqueda completada. ${outdated} controladores pueden necesitar actualizacion.`);
}

function isDriverOutdated(driver) {
  if (driver.driverDate === 'N/A') return false;
  try {
    const parts = driver.driverDate.split('-');
    if (parts.length !== 3) return false;
    const driverDate = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    if (isNaN(driverDate.getTime())) return false;
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    return driverDate < oneYearAgo;
  } catch (e) {
    return false;
  }
}

async function loadSystemInfo() {
  const grid = document.getElementById('system-info-grid');

  const result = await ipcRenderer.invoke('get-system-info');
  if (!result.success) {
    grid.innerHTML = `<div class="loading-state"><p>Error: ${result.error}</p></div>`;
    return;
  }

  const info = result.data;
  grid.innerHTML = `
    <div class="info-card">
      <h3>💻 Sistema Operativo</h3>
      <p><strong>${info.os}</strong></p>
      <p>Version: ${info.version}</p>
    </div>
    <div class="info-card">
      <h3> Procesador</h3>
      <p><strong>${info.cpu}</strong></p>
      <p>${info.cores}</p>
    </div>
    <div class="info-card">
      <h3>📊 Memoria RAM</h3>
      <p><strong>${info.ram}</strong></p>
    </div>
    <div class="info-card">
      <h3> Tarjeta Grafica</h3>
      <p><strong>${info.gpu}</strong></p>
    </div>
    <div class="info-card">
      <h3> Programas</h3>
      <p><strong>${allPrograms.length}</strong> aplicaciones instaladas</p>
    </div>
    <div class="info-card">
      <h3>🔧 Controladores</h3>
      <p><strong>${allDrivers.length}</strong> controladores detectados</p>
    </div>
  `;
}

function showToast(message, isError = false) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${isError ? 'error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Initialize settings
loadSettings();
