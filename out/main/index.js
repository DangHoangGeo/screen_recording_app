"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
const electron = require("electron");
const path = require("path");
const promises = require("fs/promises");
const child_process = require("child_process");
const fs = require("fs");
const is = {
  dev: !electron.app.isPackaged
};
const platform = {
  isWindows: process.platform === "win32",
  isMacOS: process.platform === "darwin",
  isLinux: process.platform === "linux"
};
const electronApp = {
  setAppUserModelId(id) {
    if (platform.isWindows)
      electron.app.setAppUserModelId(is.dev ? process.execPath : id);
  },
  setAutoLaunch(auto) {
    if (platform.isLinux)
      return false;
    const isOpenAtLogin = () => {
      return electron.app.getLoginItemSettings().openAtLogin;
    };
    if (isOpenAtLogin() !== auto) {
      electron.app.setLoginItemSettings({
        openAtLogin: auto,
        path: process.execPath
      });
      return isOpenAtLogin() === auto;
    } else {
      return true;
    }
  },
  skipProxy() {
    return electron.session.defaultSession.setProxy({ mode: "direct" });
  }
};
const optimizer = {
  watchWindowShortcuts(window, shortcutOptions) {
    if (!window)
      return;
    const { webContents } = window;
    const { escToCloseWindow = false, zoom = false } = shortcutOptions || {};
    webContents.on("before-input-event", (event, input) => {
      if (input.type === "keyDown") {
        if (!is.dev) {
          if (input.code === "KeyR" && (input.control || input.meta))
            event.preventDefault();
        } else {
          if (input.code === "F12") {
            if (webContents.isDevToolsOpened()) {
              webContents.closeDevTools();
            } else {
              webContents.openDevTools({ mode: "undocked" });
              console.log("Open dev tool...");
            }
          }
        }
        if (escToCloseWindow) {
          if (input.code === "Escape" && input.key !== "Process") {
            window.close();
            event.preventDefault();
          }
        }
        if (!zoom) {
          if (input.code === "Minus" && (input.control || input.meta))
            event.preventDefault();
          if (input.code === "Equal" && input.shift && (input.control || input.meta))
            event.preventDefault();
        }
      }
    });
  },
  registerFramelessWindowIpc() {
    electron.ipcMain.on("win:invoke", (event, action) => {
      const win = electron.BrowserWindow.fromWebContents(event.sender);
      if (win) {
        if (action === "show") {
          win.show();
        } else if (action === "showInactive") {
          win.showInactive();
        } else if (action === "min") {
          win.minimize();
        } else if (action === "max") {
          const isMaximized = win.isMaximized();
          if (isMaximized) {
            win.unmaximize();
          } else {
            win.maximize();
          }
        } else if (action === "close") {
          win.close();
        }
      }
    });
  }
};
function registerCaptureHandlers() {
  electron.ipcMain.handle("capture:getSources", async () => {
    const sources = await electron.desktopCapturer.getSources({
      types: ["window", "screen"],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: true
    });
    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      thumbnail: source.thumbnail.toDataURL(),
      appIcon: source.appIcon?.toDataURL() ?? null,
      display_id: source.display_id
    }));
  });
  electron.ipcMain.handle("capture:getAudioSources", async () => {
    return [];
  });
}
let currentTmpPath = null;
let streamingTmpPath = null;
function registerRecordingHandlers() {
  electron.ipcMain.handle("recording:saveTmp", async (_event, buffer) => {
    const tmpDir = electron.app.getPath("temp");
    const tmpPath = path.join(tmpDir, `screencast-${Date.now()}.webm`);
    await promises.writeFile(tmpPath, Buffer.from(buffer));
    currentTmpPath = tmpPath;
    return tmpPath;
  });
  electron.ipcMain.handle("recording:getTmpPath", () => currentTmpPath);
  electron.ipcMain.handle("recording:initChunkStream", async () => {
    const tmpDir = electron.app.getPath("temp");
    streamingTmpPath = path.join(tmpDir, `screencast-${Date.now()}.webm`);
    await promises.writeFile(streamingTmpPath, Buffer.alloc(0));
    return streamingTmpPath;
  });
  electron.ipcMain.handle("recording:appendChunk", async (_event, buffer) => {
    if (!streamingTmpPath) throw new Error("No active chunk stream");
    await promises.appendFile(streamingTmpPath, Buffer.from(buffer));
  });
  electron.ipcMain.handle("recording:finalizeChunkStream", () => {
    if (!streamingTmpPath) throw new Error("No active chunk stream");
    currentTmpPath = streamingTmpPath;
    const path2 = streamingTmpPath;
    streamingTmpPath = null;
    return path2;
  });
}
class FFmpegService {
  getBinaryPath() {
    if (is.dev) {
      return path.join(electron.app.getAppPath(), "resources", "ffmpeg", "ffmpeg");
    }
    return path.join(process.resourcesPath, "ffmpeg", "ffmpeg");
  }
  async encode(inputPath, outputPath, opts, onProgress) {
    try {
      await this.runEncode(inputPath, outputPath, opts, onProgress, "hevc_hw");
    } catch {
      console.warn("HEVC hardware encoder failed, falling back to H.264");
      await this.runEncode(inputPath, outputPath, opts, onProgress, "h264_sw");
    }
  }
  runEncode(inputPath, outputPath, opts, onProgress, profile) {
    const { quality, fps, trimStartMs, trimEndMs } = opts;
    const trimArgs = [
      ...typeof trimStartMs === "number" && trimStartMs > 0 ? ["-ss", formatFfmpegTime(trimStartMs)] : [],
      ...typeof trimEndMs === "number" && trimEndMs > 0 ? ["-to", formatFfmpegTime(trimEndMs)] : []
    ];
    let videoArgs;
    if (profile === "hevc_hw") {
      const qScale = quality === "lossless" ? "60" : quality === "high" ? "50" : "35";
      videoArgs = [
        "-c:v",
        "hevc_videotoolbox",
        "-q:v",
        qScale,
        "-tag:v",
        "hvc1",
        // Required for Apple/QuickTime compatibility
        "-pix_fmt",
        "yuv420p"
        // Maximum player compatibility
      ];
    } else {
      const crf = quality === "lossless" ? "16" : quality === "high" ? "20" : "26";
      videoArgs = [
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        crf,
        "-profile:v",
        "high",
        "-level",
        "4.2",
        "-pix_fmt",
        "yuv420p"
      ];
    }
    const args = [
      "-i",
      inputPath,
      ...trimArgs,
      ...videoArgs,
      "-vf",
      "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1",
      "-r",
      String(fps),
      "-c:a",
      "aac",
      "-b:a",
      "320k",
      "-movflags",
      "+faststart",
      // Web-optimised for YouTube / streaming
      "-y",
      outputPath
    ];
    return new Promise((resolve, reject) => {
      const ffmpeg2 = child_process.spawn(this.getBinaryPath(), args);
      let duration = 0;
      let stderr = "";
      ffmpeg2.stderr.on("data", (data) => {
        const output = data.toString();
        stderr += output;
        const durationMatch = output.match(/Duration: (\d{2}):(\d{2}):(\d{2})/);
        if (durationMatch) {
          duration = parseInt(durationMatch[1]) * 3600 + parseInt(durationMatch[2]) * 60 + parseInt(durationMatch[3]);
        }
        const timeMatch = output.match(/time=(\d{2}):(\d{2}):(\d{2})/);
        if (timeMatch && duration > 0) {
          const current = parseInt(timeMatch[1]) * 3600 + parseInt(timeMatch[2]) * 60 + parseInt(timeMatch[3]);
          onProgress(Math.min(current / duration * 100, 99));
        }
      });
      ffmpeg2.on("close", (code) => {
        if (code === 0) {
          onProgress(100);
          resolve();
        } else {
          reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-500)}`));
        }
      });
      ffmpeg2.on("error", reject);
    });
  }
}
function formatFfmpegTime(ms) {
  const totalSec = Math.max(0, ms / 1e3);
  return totalSec.toFixed(3);
}
const ffmpeg = new FFmpegService();
function registerExportHandlers() {
  electron.ipcMain.handle(
    "export:process",
    async (event, tmpPath, opts) => {
      const outputPath = tmpPath.replace(".webm", ".mp4");
      await ffmpeg.encode(tmpPath, outputPath, opts, (progress) => {
        event.sender.send("export:progress", progress);
      });
      return outputPath;
    }
  );
  electron.ipcMain.handle("export:save", async (_event, sourcePath) => {
    const win = electron.BrowserWindow.getFocusedWindow();
    const { filePath, canceled } = await electron.dialog.showSaveDialog(win, {
      defaultPath: `screencast-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.mp4`,
      filters: [{ name: "Video", extensions: ["mp4"] }]
    });
    if (canceled || !filePath) return null;
    const { copyFile } = await import("fs/promises");
    await copyFile(sourcePath, filePath);
    return filePath;
  });
  electron.ipcMain.handle("export:openFile", (_event, filePath) => {
    return electron.shell.openPath(filePath);
  });
  electron.ipcMain.handle("export:showInFinder", (_event, filePath) => {
    electron.shell.showItemInFolder(filePath);
  });
}
function registerSystemHandlers() {
  electron.ipcMain.handle("system:checkPermissions", async () => {
    const screenStatus = electron.systemPreferences.getMediaAccessStatus("screen");
    const cameraStatus = electron.systemPreferences.getMediaAccessStatus("camera");
    const micStatus = electron.systemPreferences.getMediaAccessStatus("microphone");
    return {
      screen: screenStatus,
      camera: cameraStatus,
      microphone: micStatus
    };
  });
  electron.ipcMain.handle("system:requestCameraPermission", async () => {
    return electron.systemPreferences.askForMediaAccess("camera");
  });
  electron.ipcMain.handle("system:requestMicPermission", async () => {
    return electron.systemPreferences.askForMediaAccess("microphone");
  });
  electron.ipcMain.handle("system:getVersion", () => electron.app.getVersion());
  electron.ipcMain.handle("system:openScreenPrivacy", () => {
    return electron.shell.openExternal(
      "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture"
    );
  });
}
let tray = null;
function createTray(win) {
  if (tray) return tray;
  const iconPath = electron.app.isPackaged ? path.join(process.resourcesPath, "tray-icon.png") : path.join(electron.app.getAppPath(), "resources", "tray-icon.png");
  const baseIcon = fs.existsSync(iconPath) ? electron.nativeImage.createFromPath(iconPath) : electron.nativeImage.createEmpty();
  tray = new electron.Tray(baseIcon.isEmpty() ? electron.nativeImage.createEmpty() : baseIcon.resize({ width: 16, height: 16 }));
  tray.setToolTip("ScreenCast Studio");
  const updateMenu = (isRecording) => {
    tray?.setContextMenu(
      electron.Menu.buildFromTemplate([
        { label: isRecording ? "● Recording" : "ScreenCast Studio", enabled: false },
        { type: "separator" },
        {
          label: isRecording ? "Stop Recording" : "Start Recording",
          click: () => win.webContents.send("tray:toggleRecording")
        },
        { type: "separator" },
        { label: "Show App", click: () => win.show() },
        { label: "Quit", click: () => electron.app.quit() }
      ])
    );
  };
  updateMenu(false);
  electron.ipcMain.removeHandler?.("tray:setRecording");
  electron.ipcMain.handle("tray:setRecording", (_e, isRecording) => {
    tray?.setTitle(isRecording ? "⏺" : "");
    updateMenu(isRecording);
  });
  return tray;
}
function createWindow() {
  const mainWindow = new electron.BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    // macOS native traffic lights inside the window chrome
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 16, y: 16 },
    vibrancy: "under-window",
    visualEffectState: "active",
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      sandbox: false,
      // Security: no direct node access in renderer
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  mainWindow.on("ready-to-show", () => {
    mainWindow.show();
  });
  mainWindow.webContents.setWindowOpenHandler((details) => {
    electron.shell.openExternal(details.url);
    return { action: "deny" };
  });
  if (is.dev && process.env["ELECTRON_RENDERER_URL"]) {
    mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../renderer/index.html"));
  }
  return mainWindow;
}
electron.app.whenReady().then(() => {
  electronApp.setAppUserModelId("com.screencast-studio");
  electron.app.on("browser-window-created", (_, window) => {
    optimizer.watchWindowShortcuts(window);
  });
  registerCaptureHandlers();
  registerRecordingHandlers();
  registerExportHandlers();
  registerSystemHandlers();
  const mainWindow = createWindow();
  createTray(mainWindow);
  electron.app.on("activate", () => {
    if (electron.BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
electron.app.on("window-all-closed", () => {
  if (process.platform !== "darwin") electron.app.quit();
});
