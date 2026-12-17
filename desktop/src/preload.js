"use strict";

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("eskaDesktop", {
  isDesktop: true,
  retry: () => ipcRenderer.invoke("eska:retry"),
  getAppInfo: () => ipcRenderer.invoke("eska:get-app-info"),
});
