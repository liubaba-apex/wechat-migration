/// <reference types="vite/client" />

interface ElectronAPI {
  configDatabase: (config: any) => Promise<any>;
  configWechat: (config: any) => Promise<any>;
  validateToken: (appId: string, secret: string) => Promise<boolean>;
  startMigration: () => Promise<any>;
  onProgress: (callback: (data: any) => void) => void;
  onLog: (callback: (data: any) => void) => void;
  exportCsv: () => Promise<any>;
}

interface Window {
  electronAPI: ElectronAPI;
}

