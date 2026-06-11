# 🐳 DockHUD

[![GitHub license](https://img.shields.io/github/license/AyushRawt/DockHUD?style=for-the-badge&color=blue)](https://github.com/AyushRawt/DockHUD/blob/main/LICENSE)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-green?style=for-the-badge&logo=node.js)](https://nodejs.org/)
[![Electron Version](https://img.shields.io/badge/electron-v30.5.1-47848F?style=for-the-badge&logo=electron)](https://www.electronjs.org/)
[![Platform Support](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey?style=for-the-badge)](https://github.com/AyushRawt/DockHUD)

A beautiful, real-time Docker container monitoring desktop application built with Electron, React, and TypeScript. Featuring a premium glassmorphic UI, live streaming metrics, and seamless cross-platform support.

---

## 📖 Table of Contents
* [✨ Features](#-features)
* [🎬 Demo Modes](#-demo-modes)
* [🚀 Quick Start](#-quick-start)
* [🏗️ Architecture](#%EF%B8%8F-architecture)
* [⌨️ Keyboard Shortcuts](#%EF%B8%8F-keyboard-shortcuts)
* [🔧 Configuration](#-configuration)
* [🧪 Testing & Quality](#-testing--quality)
* [📦 Building & Distribution](#-building--distribution)
* [🤝 Contributing](#-contributing)
* [📝 License](#-license)

---

## ✨ Features

| Category | Feature | Description |
|---|---|---|
| 🎨 **UI/UX** | **Glassmorphic UI** | Modern dashboard design with layered blur effects, vibrant dark modes, and responsive grids. |
| 📊 **Telemetry** | **Real-time Metrics** | Streams CPU, memory, network, and block I/O statistics updated every second. |
| 📈 **Charts** | **Sparkline Charts** | Lightweight, animated trend indicators to visualize container health at a glance. |
| 🔔 **Alerts** | **Smart Notifications** | Triggers system-native OS notifications when user-configured threshold limits are exceeded. |
| ⌨️ **UX** | **Keyboard Shortcuts** | Refresh logs, focus search inputs, or dismiss panels instantly with specialized hotkeys. |
| 🔄 **Streaming** | **Auto-refresh** | Employs live IPC event streams with polling fallback mechanisms to preserve reliability. |
| 🎭 **DevOps** | **Mock Mode** | Run with full-featured simulated metrics if Docker is not installed or active. |
| ♿ **A11y** | **Accessibility** | Built with full keyboard navigation support, tab-stops, and ARIA labels. |

---

## 🎬 Demo Modes

* **Live Mode (Docker Running):** Queries your local Docker daemon to render real containers, control states, and stream real-time utilization graphs.
* **Mock Mode (Docker Offline):** Automatically switches to mock telemetry with realistic animated graphs to showcase features for design reviews, demos, or offline development.

---

## 🚀 Quick Start

### Prerequisites
* **Node.js:** `>= 18.0.0`
* **npm:** `>= 9.0.0`
* **Docker Desktop:** (Optional — the app launches in mock mode automatically if Docker is offline)

### Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/AyushRawt/DockHUD.git
   cd DockHUD
   ```

2. **Install root dependencies:**
   ```bash
   npm install
   ```

3. **Install frontend dependencies:**
   ```bash
   cd renderer
   npm install
   cd ..
   ```

### Running Locally

* **Run in Development Mode:**
  Runs the React Vite frontend and Electron main process concurrently:
  ```bash
  npm run dev
  ```

* **Run UI-only (Browser Mode):**
  Useful for frontend design, custom styling, or mock layout prototyping:
  ```bash
  cd renderer
  npm run dev
  # Open http://localhost:5173 in your browser
  ```

---

## 🏗️ Architecture

```text
DockHUD/
├── main/                       # Electron Main Process (System-Level)
│   ├── main.js                 # App lifecycle entry point
│   ├── preload.js              # Secure IPC bridge (contextIsolation)
│   ├── dockerService.js        # Dockerode API integrations & streams
│   ├── ipcHandlers.js          # IPC registration, settings, alerts
│   └── mock-data/
│       └── containers.json     # Mock database fallback
│
├── renderer/                   # React Frontend (User Interface)
│   ├── src/
│   │   ├── App.tsx             # Application state coordinator
│   │   ├── components/         # Dashboard & widget components
│   │   ├── hooks/              # Custom React hooks (shortcuts, events)
│   │   ├── styles/             # Global design tokens & CSS system
│   │   └── types/              # Static TypeScript type contracts
│   ├── index.html              # HTML shell template
│   └── vite.config.js          # Vite configurations
│
└── build/                      # Build configurations & icons
    └── electron-builder.config.json
```

### 🛠️ Technical Stack
* **Frontend:** React 18, TypeScript, Vite, Chart.js
* **Backend:** Electron 30, Dockerode, electron-store
* **Automation:** Jest, ESLint, concurrently, wait-on

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action | Description |
|---|---|---|
| `Cmd/Ctrl + R` | **Refresh** | Refreshes the list of containers and pulls latest states. |
| `Cmd/Ctrl + F` | **Search** | Automatically focuses the container search bar. |
| `Escape` | **Dismiss** | Closes detail panels or clears the active search field. |

---

## 🔧 Configuration

### Alert Thresholds
You can fine-tune alert thresholds inside [ipcHandlers.js](file:///c:/Users/pr094/OneDrive/Desktop/Docker/drm-desktop/main/ipcHandlers.js):
```javascript
let alertConfig = {
  cpu: 80,            // Alert when CPU usage exceeds 80%
  memory: 75,         // Alert when Memory usage exceeds 75%
  durationSec: 10,    // Threshold duration before alerting
  samplesRequired: 3  // Consecutive reading samples required
};
```

### Refresh Rate Limiting
To prevent process throttling, rate limiting is configured in the IPC stream loop (defaults to `400ms` updates):
```javascript
if (now - subscriber.lastEmit < 400) {
  continue;
}
```

---

## 🧪 Testing & Quality

Verify system integrity and code quality with the following commands:

* **Unit Testing:**
  Runs the Jest suite covering math formulas and delta calculations:
  ```bash
  npm test
  ```

* **TypeScript Compilation:**
  Type checks the entire React TypeScript codebase:
  ```bash
  cd renderer
  npm run type-check
  ```

* **Linter:**
  Scans files for syntax and styling guidelines using ESLint:
  ```bash
  cd renderer
  npm run lint
  ```

---

## 📦 Building & Distribution

Generate production-ready, distributable desktop applications:

```bash
npm run package
```

### Outputs (Output path: `dist/`)
* **Windows:** `.exe` installer (via electron-builder)
* **macOS:** `.dmg` installer (Apple Silicon/Intel architectures)
* **Linux:** `.deb`, `.AppImage`, and `.snap` binaries

---

## 🤝 Contributing

1. **Fork** the repository.
2. Create a clean feature branch: `git checkout -b feature/amazing-feature`.
3. Commit your edits: `git commit -m 'Add some amazing feature'`.
4. Push to your branch: `git push origin feature/amazing-feature`.
5. Open a **Pull Request** detailing your modifications.

---

## 📝 License

Distributed under the MIT License. See [LICENSE](file:///c:/Users/pr094/OneDrive/Desktop/Docker/drm-desktop/LICENSE) for more information.

---

<p align="center">
  Made with ❤️ by <b>Ayush Rawat</b>
</p>
