"use strict";

const path = require("node:path");
const fs = require("node:fs");
const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  screen,
  session,
  shell,
} = require("electron");
const {
  APP_TITLE,
  PARTITION,
  getAppUrl,
  isAppOrigin,
  isDocumentDownloadUrl,
  isSafeExternalUrl,
} = require("./config");

const APP_URL = getAppUrl();
const WINDOW_STATE_FILE = "window-state.json";
const ICON_PATH = path.join(__dirname, "..", "assets", "icon.png");
const OFFLINE_PAGE = path.join(__dirname, "offline.html");

let mainWindow = null;

function getWindowStatePath() {
  return path.join(app.getPath("userData"), WINDOW_STATE_FILE);
}

function loadWindowState() {
  const fallback = { width: 1360, height: 860, isMaximized: false };
  try {
    const raw = fs.readFileSync(getWindowStatePath(), "utf8");
    const saved = JSON.parse(raw);
    const width = Number.isFinite(saved.width) ? Math.max(960, saved.width) : fallback.width;
    const height = Number.isFinite(saved.height) ? Math.max(640, saved.height) : fallback.height;

    const state = {
      width,
      height,
      isMaximized: Boolean(saved.isMaximized),
    };

    if (Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
      const visibleOnAnyDisplay = screen.getAllDisplays().some((display) => {
        const b = display.workArea;
        return (
          saved.x + 120 > b.x &&
          saved.x < b.x + b.width - 120 &&
          saved.y + 80 > b.y &&
          saved.y < b.y + b.height - 80
        );
      });
      if (visibleOnAnyDisplay) {
        state.x = saved.x;
        state.y = saved.y;
      }
    }

    return state;
  } catch {
    return fallback;
  }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify(
        {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          isMaximized,
        },
        null,
        2
      )
    );
  } catch {
    // Ignore window-state write failures.
  }
}

function buildAppMenu(win) {
  const template = [
    {
      label: "Dosya",
      submenu: [
        {
          label: "Ana Sayfaya Dön",
          accelerator: "Alt+Home",
          click: () => {
            if (win && !win.isDestroyed()) {
              win.loadURL(APP_URL);
            }
          },
        },
        {
          label: "Sayfayı Yenile",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (win && !win.isDestroyed()) {
              win.webContents.reload();
            }
          },
        },
        {
          label: "Önbelleksiz Yenile",
          accelerator: "CmdOrCtrl+Shift+R",
          click: () => {
            if (win && !win.isDestroyed()) {
              win.webContents.reloadIgnoringCache();
            }
          },
        },
        { type: "separator" },
        {
          label: "Oturumu Temizle ve Yeniden Başlat",
          click: async () => {
            const response = await dialog.showMessageBox(win, {
              type: "question",
              buttons: ["İptal", "Oturumu Temizle"],
              defaultId: 0,
              cancelId: 0,
              title: "Oturumu Temizle",
              message: "Kayıtlı oturum ve önbellek temizlensin mi?",
              detail: "Bu işlemden sonra Eska Yapı hesabınıza tekrar giriş yapmanız gerekir.",
            });
            if (response.response === 1) {
              const ses = session.fromPartition(PARTITION);
              await ses.clearStorageData();
              await ses.clearCache();
              if (win && !win.isDestroyed()) {
                win.loadURL(APP_URL);
              }
            }
          },
        },
        { type: "separator" },
        {
          label: "Çıkış",
          accelerator: "Alt+F4",
          click: () => app.quit(),
        },
      ],
    },
    {
      label: "Düzenle",
      submenu: [
        { label: "Geri Al", role: "undo" },
        { label: "Yinele", role: "redo" },
        { type: "separator" },
        { label: "Kes", role: "cut" },
        { label: "Kopyala", role: "copy" },
        { label: "Yapıştır", role: "paste" },
        { label: "Tümünü Seç", role: "selectAll" },
      ],
    },
    {
      label: "Görünüm",
      submenu: [
        {
          label: "Geri",
          accelerator: "Alt+Left",
          click: () => {
            if (win && !win.isDestroyed() && win.webContents.navigationHistory.canGoBack()) {
              win.webContents.navigationHistory.goBack();
            }
          },
        },
        {
          label: "İleri",
          accelerator: "Alt+Right",
          click: () => {
            if (win && !win.isDestroyed() && win.webContents.navigationHistory.canGoForward()) {
              win.webContents.navigationHistory.goForward();
            }
          },
        },
        { type: "separator" },
        { label: "Yakınlaştır", role: "zoomIn" },
        { label: "Uzaklaştır", role: "zoomOut" },
        { label: "Varsayılan Boyut", role: "resetZoom" },
        { type: "separator" },
        { label: "Tam Ekran", role: "togglefullscreen" },
      ],
    },
    {
      label: "Yardım",
      submenu: [
        {
          label: "Tarayıcıda Aç",
          click: () => shell.openExternal(APP_URL),
        },
        {
          label: "Hakkında",
          click: () => {
            dialog.showMessageBox(win, {
              type: "info",
              title: "Eska Yapı Hakkında",
              message: "Eska Yapı Proje Yönetim Sistemi",
              detail: `Masaüstü Sürümü: ${app.getVersion()}\nSunucu: ${APP_URL}`,
              buttons: ["Tamam"],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setupDownloads(ses) {
  ses.on("will-download", (_event, item) => {
    item.setSaveDialogOptions({
      title: "Dosyayı Kaydet",
      buttonLabel: "Kaydet",
    });

    item.once("done", (_doneEvent, state) => {
      if (state === "completed" && mainWindow && !mainWindow.isDestroyed()) {
        const savedPath = item.getSavePath();
        if (savedPath) {
          shell.showItemInFolder(savedPath);
        }
      }
    });
  });
}

function createMainWindow() {
  const windowState = loadWindowState();
  const ses = session.fromPartition(PARTITION);
  setupDownloads(ses);

  mainWindow = new BrowserWindow({
    x: windowState.x,
    y: windowState.y,
    width: windowState.width,
    height: windowState.height,
    minWidth: 960,
    minHeight: 640,
    title: APP_TITLE,
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    backgroundColor: "#0d6dc5",
    show: false,
    autoHideMenuBar: false,
    webPreferences: {
      partition: PARTITION,
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });

  buildAppMenu(mainWindow);

  mainWindow.once("ready-to-show", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (windowState.isMaximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
  });

  mainWindow.on("close", () => {
    saveWindowState(mainWindow);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isDocumentDownloadUrl(url, APP_URL)) {
      mainWindow.webContents.downloadURL(url);
      return { action: "deny" };
    }

    if (isAppOrigin(url, APP_URL)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 1180,
          height: 780,
          title: APP_TITLE,
          icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
          webPreferences: {
            partition: PARTITION,
            preload: path.join(__dirname, "preload.js"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url.startsWith("file://")) return;
    if (isAppOrigin(url, APP_URL)) return;

    event.preventDefault();
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
  });

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
      // -3 is ERR_ABORTED (triggered by normal redirects or downloads)
      if (!isMainFrame || errorCode === -3) return;
      if (validatedURL && validatedURL.startsWith("file://")) return;
      mainWindow.loadFile(OFFLINE_PAGE);
    }
  );

  mainWindow.loadURL(APP_URL);
}

ipcMain.handle("eska:retry", async () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(APP_URL);
  }
});

ipcMain.handle("eska:get-app-info", () => ({
  version: app.getVersion(),
  url: APP_URL,
}));

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.eskayapi.desktop");
    createMainWindow();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
}
