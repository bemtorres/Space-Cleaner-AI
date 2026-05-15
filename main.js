const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { exec, execSync, spawn } = require('child_process');
const util = require('util');
const fs = require('fs');
const os = require('os');

const execAsync = util.promisify(exec);

let mainWindow;
let isAdmin = false;

function isAdminUser() {
  try {
    execSync('net session', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function requestAdminRestart() {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Reiniciar como Administrador',
    message: 'Para ejecutar como administrador:',
    detail: '1. Cierra esta aplicación\n2. Haz clic derecho en el acceso directo\n3. Selecciona "Ejecutar como administrador"',
    buttons: ['Entendido']
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 1000,
    minHeight: 650,
    frame: false,
    backgroundColor: '#1e2229',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: false
    }
  });

  mainWindow.loadFile('index.html');

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('admin-status', isAdmin);
  });
}

app.whenReady().then(() => {
  isAdmin = isAdminUser();
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.on('window-minimize', () => mainWindow.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window-close', () => mainWindow.close());

ipcMain.handle('get-installed-programs', async () => {
  try {
    const programs = await getInstalledPrograms();
    return { success: true, data: programs };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-drivers', async () => {
  try {
    const drivers = await getDrivers();
    return { success: true, data: drivers };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('uninstall-program', async (event, uninstallString) => {
  try {
    if (uninstallString.includes('MsiExec') || uninstallString.includes('msiexec')) {
      await execAsync(`"${uninstallString}" /quiet /norestart`);
    } else {
      await execAsync(`"${uninstallString}" /S`);
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-system-info', async () => {
  try {
    const info = await getSystemInfo();
    return { success: true, data: info };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('show-admin-instructions', async () => {
  dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Como ejecutar como Administrador',
    message: 'Para ejecutar con permisos completos:',
    detail: '1. Cierra Space Cleaner AI\n2. Busca el archivo run.bat en la carpeta\n3. Haz clic derecho → "Ejecutar como administrador"\n\nO crea un acceso directo y configúralo para ejecutar como administrador.',
    buttons: ['Entendido']
  });
  return { success: true };
});

ipcMain.handle('restart-as-admin', async () => {
  requestAdminRestart();
  return { success: true };
});

ipcMain.handle('open-location', async (event, location) => {
  try {
    if (location && location.trim()) {
      const { exec } = require('child_process');
      exec(`explorer.exe "${location}"`);
      return { success: true };
    }
    return { success: false, error: 'No location specified' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-app-icon', async (event, appPath) => {
  try {
    if (!appPath || !appPath.trim()) return null;
    const { exec } = require('child_process');
    const util = require('util');
    const execAsync = util.promisify(exec);

    const exePath = appPath.replace(/"/g, '').trim();
    const iconScript = `
      Add-Type -AssemblyName System.Drawing
      $icon = [System.Drawing.Icon]::ExtractAssociatedIcon("${exePath.replace(/\\/g, '\\\\')}")
      if ($icon) {
        $bmp = $icon.ToBitmap()
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $bytes = $ms.ToArray()
        [Convert]::ToBase64String($bytes)
      }
    `;
    const scriptPath = path.join(os.tmpdir(), `icon-${Date.now()}.ps1`);
    fs.writeFileSync(scriptPath, iconScript, { encoding: 'utf8' });

    const output = await execAsync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${scriptPath}"`, {
      maxBuffer: 1024 * 1024 * 5,
      encoding: 'utf8'
    });

    try { fs.unlinkSync(scriptPath); } catch(e) {}

    const base64 = output.stdout.trim();
    if (base64 && base64.length > 100) {
      return `data:image/png;base64,${base64}`;
    }
    return null;
  } catch (e) {
    return null;
  }
});

function runPowerShell(script) {
  const scriptPath = path.join(os.tmpdir(), `sc-${Date.now()}.ps1`);
  fs.writeFileSync(scriptPath, script, { encoding: 'utf8' });

  return new Promise((resolve, reject) => {
    const proc = spawn('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', scriptPath
    ], {
      windowsHide: true,
      encoding: 'utf8'
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', data => { stdout += data.toString(); });
    proc.stderr.on('data', data => { stderr += data.toString(); });

    proc.on('close', code => {
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      if (code !== 0) {
        reject(new Error(stderr || `PowerShell exited with code ${code}`));
      } else {
        resolve(stdout.trim());
      }
    });

    proc.on('error', err => {
      try { fs.unlinkSync(scriptPath); } catch(e) {}
      reject(err);
    });
  });
}

async function getInstalledPrograms() {
  const script = `
$ErrorActionPreference = 'Continue'
$results = @()
$keys = @(
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
)
foreach ($key in $keys) {
  Get-ItemProperty $key -ErrorAction SilentlyContinue |
  Where-Object { $_.DisplayName -ne $null -and $_.DisplayName -ne '' } |
  ForEach-Object {
    $results += @{
      DisplayName = $_.DisplayName
      DisplayVersion = if ($_.DisplayVersion) { $_.DisplayVersion } else { 'N/A' }
      Publisher = if ($_.Publisher) { $_.Publisher } else { 'Desconocido' }
      InstallDate = if ($_.InstallDate) { $_.InstallDate } else { 'N/A' }
      EstimatedSize = if ($_.EstimatedSize) { [int]$_.EstimatedSize } else { 0 }
      UninstallString = if ($_.UninstallString) { $_.UninstallString } else { '' }
      InstallLocation = if ($_.InstallLocation) { $_.InstallLocation } else { '' }
    }
  }
}
$unique = @{}
foreach ($r in $results) {
  if (-not $unique.ContainsKey($r.DisplayName)) {
    $unique[$r.DisplayName] = $r
  }
}
$unique.Values | ConvertTo-Json -Compress
`;

  try {
    const output = await runPowerShell(script);
    if (!output) return [];

    const parsed = JSON.parse(output);
    const items = Array.isArray(parsed) ? parsed : [parsed];

    return items
      .filter(item => item.DisplayName)
      .map(item => ({
        name: item.DisplayName,
        version: item.DisplayVersion || 'N/A',
        publisher: item.Publisher || 'Desconocido',
        installDate: item.InstallDate && item.InstallDate !== 'N/A' ? formatDate(item.InstallDate) : 'N/A',
        size: item.EstimatedSize && item.EstimatedSize > 0 ? formatSize(item.EstimatedSize) : 'Desconocido',
        sizeKB: item.EstimatedSize || 0,
        uninstallString: item.UninstallString || '',
        installLocation: item.InstallLocation || ''
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    console.error('Error getting programs:', error.message);
    return [];
  }
}

async function getDrivers() {
  const script = `
$ErrorActionPreference = 'Continue'
Get-CimInstance Win32_PnPSignedDriver -ErrorAction SilentlyContinue |
Where-Object { $_.DeviceName -ne $null -and $_.DeviceName -ne '' } |
Select-Object DeviceName, DriverVersion, Manufacturer, DriverDate, InfName |
Sort-Object DeviceName |
ConvertTo-Json -Compress
`;

  try {
    const output = await runPowerShell(script);
    if (!output) return [];

    const parsed = JSON.parse(output);
    const items = Array.isArray(parsed) ? parsed : [parsed];

    return items
      .filter(d => d.DeviceName)
      .map(d => {
        let driverDate = 'N/A';
        if (d.DriverDate) {
          try {
            const dateObj = new Date(d.DriverDate);
            if (!isNaN(dateObj.getTime())) {
              const year = dateObj.getFullYear();
              const month = String(dateObj.getMonth() + 1).padStart(2, '0');
              const day = String(dateObj.getDate()).padStart(2, '0');
              driverDate = `${year}-${month}-${day}`;
            }
          } catch (e) {
            driverDate = 'N/A';
          }
        }
        return {
          name: d.DeviceName,
          version: d.DriverVersion || 'N/A',
          manufacturer: d.Manufacturer || 'Desconocido',
          driverDate: driverDate,
          infName: d.InfName || 'N/A'
        };
      });
  } catch (error) {
    console.error('Error getting drivers:', error.message);
    return [];
  }
}

async function getSystemInfo() {
  const info = {};

  try {
    const output = await runPowerShell(
      'Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, OSArchitecture | ConvertTo-Json -Compress'
    );
    const data = JSON.parse(output);
    info.os = `${data.Caption} ${data.OSArchitecture}`;
    info.version = data.Version;
  } catch (e) { info.os = 'Windows'; }

  try {
    const output = await runPowerShell(
      'Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors | ConvertTo-Json -Compress'
    );
    const data = JSON.parse(output);
    info.cpu = data.Name;
    info.cores = `${data.NumberOfCores} nucleos (${data.NumberOfLogicalProcessors} logicos)`;
  } catch (e) { info.cpu = 'N/A'; }

  try {
    const output = await runPowerShell(
      'Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory | ConvertTo-Json -Compress'
    );
    const data = JSON.parse(output);
    info.ram = `${(data.TotalPhysicalMemory / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  } catch (e) { info.ram = 'N/A'; }

  try {
    const output = await runPowerShell(
      'Get-CimInstance Win32_VideoController | Select-Object Name | ConvertTo-Json -Compress'
    );
    const data = JSON.parse(output);
    info.gpu = Array.isArray(data) ? data.map(g => g.Name).join(', ') : data.Name;
  } catch (e) { info.gpu = 'N/A'; }

  return info;
}

function formatDate(dateStr) {
  if (!dateStr || dateStr.length !== 8 || isNaN(dateStr)) return 'N/A';
  try {
    const year = dateStr.substring(0, 4);
    const month = dateStr.substring(4, 6);
    const day = dateStr.substring(6, 8);
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const monthIdx = parseInt(month) - 1;
    if (monthIdx < 0 || monthIdx > 11) return 'N/A';
    return `${parseInt(day)} ${months[monthIdx]} ${year}`;
  } catch (e) {
    return 'N/A';
  }
}

function formatSize(kb) {
  if (!kb || kb === 0) return 'Desconocido';
  if (kb >= 1048576) return (kb / 1048576).toFixed(1) + ' GB';
  if (kb >= 1024) return (kb / 1024).toFixed(1) + ' MB';
  return kb + ' KB';
}
