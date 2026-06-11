# 🐳 Docker Resource Monitor (DRM)

A beautiful, real-time Docker container monitoring desktop application built with Electron, React, and TypeScript.

## ✨ Features
- 🎨 **Glassmorphic UI** – Modern design with layered blur effects and responsive layouts
- 📊 **Real-time Metrics** – CPU, memory, network, and block I/O refreshed every second
- 📈 **Sparkline Charts** – Trend indicators that visualize health at a glance
- 🔔 **Smart Alerts** – Configurable thresholds with native OS notifications
- ⌨️ **Keyboard Shortcuts** – Cmd/Ctrl+R refresh, Cmd/Ctrl+F search, Escape to close panels
- 🔄 **Auto-refresh** – Live streaming stats with fallbacks to polling if needed
- 🎭 **Mock Mode** – Full-featured development mode when Docker isn’t available
- 🌐 **Cross-platform** – Windows, macOS, and Linux builds via electron-builder
- ♿ **Accessible** – WCAG 2.1 AA-friendly with keyboard navigation and ARIA labels

## 🎬 Demo
**With Docker Running** – Displays live containers, sparklines, interactive detail charts, and actionable controls.

**Without Docker (Mock Mode)** – Uses bundled sample data to showcase the UI for demos or design reviews.

## 🚀 Quick Start
### Prerequisites
- Node.js 18+ and npm 9+
- Docker Desktop *(optional – runs in mock mode without it)*

### Installation
```bash
git clone https://github.com/yourusername/docker-resource-monitor.git
cd docker-resource-monitor
npm install
cd renderer && npm install && cd ..
```

### Run in development
```bash
npm run dev
```

### Build for production
```bash
npm run package
```

## 📖 Usage
### Development Mode
**With Docker:**
```bash
npm run dev
# Dashboard shows real Docker containers with live metrics
```

**Without Docker (Mock Mode):**
```bash
# main/dockerService.js uses mock mode when DRM_MOCK=true or --mock flag is passed
npm run dev
# Dashboard shows sample containers with animated metrics
```

**Browser Mode:**
```bash
cd renderer
npm run dev
# Open http://localhost:5173 for UI-only testing
```

### Keyboard Shortcuts
- Cmd/Ctrl + R – Refresh containers
- Cmd/Ctrl + F – Focus search box
- Escape – Close detail panel or clear search

### Container Actions
- **View Details** – Click any container card for metrics, limits, and logs tabs
- **Restart** – Triggered via action button on card hover
- **Logs** – Stubbed for future release (coming soon)
- **Terminal** – Stubbed for future release (coming soon)

## 🏗️ Architecture
```

├── main/                      # Electron main process
│   ├── main.js               # App entry point
│   ├── preload.js            # IPC bridge
│   ├── dockerService.js      # Docker API integration
│   ├── ipcHandlers.js        # IPC channel handlers
│   └── mock-data/
│       └── containers.json   # Mock data
│
├── renderer/                  # React frontend
│   ├── src/
│   │   ├── App.tsx           # Main component
│   │   ├── components/       # UI components
│   │   ├── hooks/            # Custom hooks
│   │   ├── styles/           # Global styles & tokens
│   │   └── types/            # TypeScript types
│   ├── index.html
│   └── vite.config.js
│
└── build/
		└── electron-builder.config.json
```

### Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Chart.js, Tailwind-inspired CSS tokens
- **Backend:** Electron 30, Dockerode, electron-store
- **Development:** ESLint, TypeScript ESLint, Jest, Concurrently

## 🔧 Configuration
### Alert Thresholds
Edit `main/ipcHandlers.js`:
```javascript
let alertConfig = {
	cpu: 80,         // CPU threshold (%)
	memory: 75,      // Memory threshold (%)
	durationSec: 10, // Sustained duration
	samplesRequired: 3 // Consecutive samples
};
```

### Refresh Rate
Also in `main/ipcHandlers.js`:
```javascript
// Throttle stats updates (default: 400ms minimum)
if (now - subscriber.lastEmit < 400) {
	continue;
}
```

## 📦 Building & Distribution
```bash
npm run package
```
Outputs include:
- Windows installer: `dist/drm-desktop-0.1.0-setup.exe`
- macOS DMG: `dist/Docker Resource Monitor.dmg`
- Linux packages: `dist/drm-desktop_0.1.0_amd64.deb` (and others per config)

### Code Signing (optional)
Add to `build/electron-builder.config.json`:

**Windows:**
```json
"win": {
	"certificateFile": "path/to/cert.pfx",
	"certificatePassword": "password"
}
```

**macOS:**
```json
"mac": {
	"identity": "Developer ID Application: Your Name (TEAM_ID)"
}
```

## 🧪 Testing
```bash
# Type checking
cd renderer && npm run type-check

# Unit tests
npm test

# Lint
cd renderer && npm run lint
```

## 🤝 Contributing
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License
This project is licensed under the MIT License – see [`LICENSE`](./LICENSE) for details.

## 🙏 Acknowledgments
- Docker for the container platform powering the ecosystem
- Electron for the cross-platform desktop runtime
- React community for powerful UI tooling

## 📧 Contact
- **Author:** Ayush Rawat
- **Email:** your.email@example.com
- **GitHub:** [@yourusername](https://github.com/yourusername)

## 🗺️ Roadmap
- Container logs viewer
- Interactive terminal access
- Docker image management
- Docker Compose support
- Historical metrics (24h/7d/30d)
- Export metrics to CSV
- Dark/Light theme toggle
- Multi-language support
- Auto-updater integration

---

Made with ❤️ by Ayush Rawat
