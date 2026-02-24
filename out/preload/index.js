"use strict";
const electron = require("electron");
const electronAPI = {
  ipcRenderer: {
    send(channel, ...args) {
      electron.ipcRenderer.send(channel, ...args);
    },
    sendTo(webContentsId, channel, ...args) {
      const electronVer = process.versions.electron;
      const electronMajorVer = electronVer ? parseInt(electronVer.split(".")[0]) : 0;
      if (electronMajorVer >= 28) {
        throw new Error('"sendTo" method has been removed since Electron 28.');
      } else {
        electron.ipcRenderer.sendTo(webContentsId, channel, ...args);
      }
    },
    sendSync(channel, ...args) {
      return electron.ipcRenderer.sendSync(channel, ...args);
    },
    sendToHost(channel, ...args) {
      electron.ipcRenderer.sendToHost(channel, ...args);
    },
    postMessage(channel, message, transfer) {
      electron.ipcRenderer.postMessage(channel, message, transfer);
    },
    invoke(channel, ...args) {
      return electron.ipcRenderer.invoke(channel, ...args);
    },
    on(channel, listener) {
      electron.ipcRenderer.on(channel, listener);
      return () => {
        electron.ipcRenderer.removeListener(channel, listener);
      };
    },
    once(channel, listener) {
      electron.ipcRenderer.once(channel, listener);
      return () => {
        electron.ipcRenderer.removeListener(channel, listener);
      };
    },
    removeListener(channel, listener) {
      electron.ipcRenderer.removeListener(channel, listener);
      return this;
    },
    removeAllListeners(channel) {
      electron.ipcRenderer.removeAllListeners(channel);
    }
  },
  webFrame: {
    insertCSS(css) {
      return electron.webFrame.insertCSS(css);
    },
    setZoomFactor(factor) {
      if (typeof factor === "number" && factor > 0) {
        electron.webFrame.setZoomFactor(factor);
      }
    },
    setZoomLevel(level) {
      if (typeof level === "number") {
        electron.webFrame.setZoomLevel(level);
      }
    }
  },
  webUtils: {
    getPathForFile(file) {
      return electron.webUtils.getPathForFile(file);
    }
  },
  process: {
    get platform() {
      return process.platform;
    },
    get versions() {
      return process.versions;
    },
    get env() {
      return { ...process.env };
    }
  }
};
const api = {
  capture: {
    getSources: () => electron.ipcRenderer.invoke("capture:getSources"),
    getAudioSources: () => electron.ipcRenderer.invoke("capture:getAudioSources")
  },
  recording: {
    saveTmp: (buffer) => electron.ipcRenderer.invoke("recording:saveTmp", buffer),
    getTmpPath: () => electron.ipcRenderer.invoke("recording:getTmpPath"),
    initChunkStream: () => electron.ipcRenderer.invoke("recording:initChunkStream"),
    appendChunk: (buffer) => electron.ipcRenderer.invoke("recording:appendChunk", buffer),
    finalizeChunkStream: () => electron.ipcRenderer.invoke("recording:finalizeChunkStream")
  },
  export: {
    process: (tmpPath, opts) => electron.ipcRenderer.invoke("export:process", tmpPath, opts),
    onProgress: (cb) => {
      const listener = (_event, pct) => cb(pct);
      electron.ipcRenderer.on("export:progress", listener);
      return () => electron.ipcRenderer.removeListener("export:progress", listener);
    },
    save: (sourcePath) => electron.ipcRenderer.invoke("export:save", sourcePath),
    openFile: (filePath) => electron.ipcRenderer.invoke("export:openFile", filePath),
    showInFinder: (filePath) => electron.ipcRenderer.invoke("export:showInFinder", filePath)
  },
  system: {
    checkPermissions: () => electron.ipcRenderer.invoke("system:checkPermissions"),
    requestCameraPermission: () => electron.ipcRenderer.invoke("system:requestCameraPermission"),
    requestMicPermission: () => electron.ipcRenderer.invoke("system:requestMicPermission"),
    getVersion: () => electron.ipcRenderer.invoke("system:getVersion"),
    openScreenPrivacy: () => electron.ipcRenderer.invoke("system:openScreenPrivacy")
  },
  tray: {
    setRecording: (isRecording) => electron.ipcRenderer.invoke("tray:setRecording", isRecording),
    onToggleRecording: (cb) => {
      const listener = () => cb();
      electron.ipcRenderer.on("tray:toggleRecording", listener);
      return () => electron.ipcRenderer.removeListener("tray:toggleRecording", listener);
    }
  }
};
if (process.contextIsolated) {
  try {
    electron.contextBridge.exposeInMainWorld("electron", electronAPI);
    electron.contextBridge.exposeInMainWorld("electronAPI", api);
  } catch (error) {
    console.error(error);
  }
} else {
  window.electron = electronAPI;
  window.electronAPI = api;
}
