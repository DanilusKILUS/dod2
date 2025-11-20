const { app, BrowserWindow, Notification, ipcMain } = require('electron');
const { spawn } = require('child_process');
const path = require('path');

let mainWindow;
let serverProcess;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 1000,
        minHeight: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true
        },
        icon: path.join(__dirname, 'assets', 'icon.png'),
        frame: true,
        titleBarStyle: 'default',
        backgroundColor: '#36393f',
        title: 'Granit'
    });

    // Load the app
    const preferredPort = process.env.PORT || 3000;

    const tryLoad = (ports, attempts = 20, delayMs = 500) => {
        let attempt = 0;
        const loadNext = () => {
            if (attempt >= attempts) return;
            const port = ports[attempt % ports.length];
            attempt++;
            mainWindow.loadURL(`http://localhost:${port}/login.html`).catch(() => {});
            setTimeout(loadNext, delayMs);
        };
        loadNext();
    };

    const portsToTry = [Number(preferredPort), Number(preferredPort) === 3000 ? 3001 : 3000];
    tryLoad(portsToTry);

    // Open DevTools in development
    if (process.env.NODE_ENV === 'development') {
        mainWindow.webContents.openDevTools();
    }

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Handle notifications
    ipcMain.on('show-notification', (event, { title, body }) => {
        if (Notification.isSupported()) {
            new Notification({
                title,
                body,
                icon: path.join(__dirname, 'assets', 'icon.png')
            }).show();
        }
    });

    // Handle minimize to tray
    mainWindow.on('minimize', (event) => {
        event.preventDefault();
        mainWindow.hide();
    });

    mainWindow.on('close', (event) => {
        if (!app.isQuiting) {
            event.preventDefault();
            mainWindow.hide();
        }
    });
}

function startBackend() {
    const env = { ...process.env };
    if (!env.PORT) env.PORT = '3000';
    serverProcess = spawn('node', ['server.js'], {
        cwd: __dirname,
        env,
        stdio: 'inherit'
    });
    serverProcess.on('exit', (code, signal) => {
        console.log(`[backend] exited code=${code} signal=${signal}`);
    });
}

app.on('ready', () => {
    startBackend();
    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    if (mainWindow === null) {
        createWindow();
    } else {
        mainWindow.show();
    }
});

app.on('before-quit', () => {
    app.isQuiting = true;
    try {
        if (serverProcess) {
            serverProcess.kill();
        }
    } catch (e) {}
});

// Auto-updater (optional, guarded)
let autoUpdater = null;
try {
    ({ autoUpdater } = require('electron-updater'));
} catch (e) {
    // electron-updater is optional in dev; skip if not installed
}

if (process.platform !== 'linux' && autoUpdater) {
    autoUpdater.on('update-downloaded', () => {
        autoUpdater.quitAndInstall();
    });
    
    app.on('ready', () => {
        if (process.env.NODE_ENV === 'production') {
            autoUpdater.checkForUpdates();
        }
    });
}