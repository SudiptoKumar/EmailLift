import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.sudiptokumar.emaillift',
  appName: 'EmailLift',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
