import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { PublisherGithub } from '@electron-forge/publisher-github';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';
import { WebpackPlugin } from '@electron-forge/plugin-webpack';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import * as path from 'path';
import * as fs from 'fs-extra';

import { mainConfig } from './webpack.main.config';
import { rendererConfig } from './webpack.renderer.config';
import { preloadConfig } from './webpack.preload.config';

/**
 * Copy a native node module (and its dependencies) into the packaged app's
 * node_modules so that webpack externals can resolve at runtime.
 */
async function copyNativeModules(buildPath: string): Promise<void> {
  const modules = ['uiohook-napi', 'node-gyp-build'];
  for (const mod of modules) {
    const src = path.resolve(__dirname, 'node_modules', mod);
    const dest = path.resolve(buildPath, 'node_modules', mod);
    if (fs.existsSync(src)) {
      await fs.copy(src, dest);
    }
  }
}

const config: ForgeConfig = {
  packagerConfig: {
    asar: {
      unpack: '**/node_modules/{uiohook-napi,node-gyp-build}/**',
    },
    name: 'Text Expander',
    executableName: 'text-expander',
    icon: './resources/icon',
    extraResource: ['./resources/tray-icon.png'],
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({
      name: 'TextExpander',
      setupExe: 'TextExpanderSetup.exe',
      setupIcon: './resources/icon.ico',
      iconUrl: 'https://raw.githubusercontent.com/rgerardis-ottermate/milestones-text-expander/main/resources/icon.ico',
      description: 'A system-wide text expander for Windows',
    }),
    new MakerZIP({}, ['win32']),
  ],
  publishers: [
    new PublisherGithub({
      repository: {
        owner: 'rgerardis-ottermate',
        name: 'Text-Expander',
      },
      prerelease: false,
    }),
  ],
  hooks: {
    packageAfterCopy: async (_config, buildPath) => {
      await copyNativeModules(buildPath);
    },
  },
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new WebpackPlugin({
      mainConfig,
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: './src/renderer/index.html',
            js: './src/renderer/index.tsx',
            name: 'main_window',
            preload: {
              js: './src/preload.ts',
              config: preloadConfig,
            },
          },
        ],
      },
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
