import { contextBridge, ipcRenderer } from 'electron';

// 暴露API到渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 数据库相关
  configDatabase: (config: any) => ipcRenderer.invoke('config-database', config),
  
  // 微信配置相关
  configWechat: (config: any) => ipcRenderer.invoke('config-wechat', config),
  validateToken: (appId: string, secret: string) => ipcRenderer.invoke('validate-token', appId, secret),
  
  // 迁移相关
  preCheckMigration: () => ipcRenderer.invoke('pre-check-migration'),
  startMigration: (options?: { skipMigrated?: boolean }) => ipcRenderer.invoke('start-migration', options),
  
  // 进度监听
  onProgress: (callback: (data: any) => void) => {
    ipcRenderer.on('migration-progress', (_event, data) => callback(data));
  },
  
  // 日志监听
  onLog: (callback: (data: any) => void) => {
    ipcRenderer.on('migration-log', (_event, data) => callback(data));
  },
  
  // 导出CSV
  exportCsv: () => ipcRenderer.invoke('export-csv')
});

// 类型声明
export interface ElectronAPI {
  configDatabase: (config: any) => Promise<any>;
  configWechat: (config: any) => Promise<any>;
  validateToken: (appId: string, secret: string) => Promise<boolean>;
  preCheckMigration: () => Promise<any>;
  startMigration: (options?: { skipMigrated?: boolean }) => Promise<any>;
  onProgress: (callback: (data: any) => void) => void;
  onLog: (callback: (data: any) => void) => void;
  exportCsv: () => Promise<any>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

