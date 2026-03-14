# Milestones Text Expander

A system-wide text expander for Windows, built with Electron.

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or later (includes npm)

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd milestones-text-expander

# Install dependencies
npm install
```

## Usage

### Development

```bash
npm start
```

This launches the app in development mode using Electron Forge.

### Building

```bash
# Create a distributable package
npm run make
```

Platform-specific installers are generated in the `out/` directory:

- **Windows** — Squirrel installer (`.exe`)
- **Linux** — `.deb` and `.rpm` packages
- **macOS** — `.zip` archive

## License

MIT
