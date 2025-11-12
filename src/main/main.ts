import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import { initDatabase, storeMappings, closeDatabase } from './database';
import { getAccessToken, fetchAllUsers, convertOpenIds, validateAccessToken } from './wechat-api';
import { logger } from './logger';
import CryptoJS from 'crypto-js';
import Papa from 'papaparse';
import fs from 'fs';

let mainWindow: BrowserWindow | null = null;
let wechatConfig: any = null;
let currentAccessToken: string = '';

// 加密密钥
const ENCRYPTION_KEY = 'migration-tool-secret-key';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 开发环境加载vite服务器，生产环境加载打包后的文件
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  await closeDatabase();
});

// IPC处理器

// 配置数据库
ipcMain.handle('config-database', async (_event, config) => {
  try {
    logger.info('开始配置数据库');
    const result = await initDatabase(config);
    
    if (result.success) {
      sendLog('success', '数据库连接成功');
    } else {
      sendLog('error', `数据库连接失败: ${result.error}`);
    }
    
    return result;
  } catch (error: any) {
    logger.error('配置数据库失败:', error);
    sendLog('error', `配置数据库失败: ${error.message}`);
    return { success: false, error: error.message };
  }
});

// 配置微信
ipcMain.handle('config-wechat', async (_event, config) => {
  try {
    logger.info('开始配置微信账号');
    
    // 加密存储secret
    const encryptedOldSecret = CryptoJS.AES.encrypt(config.oldAppSecret, ENCRYPTION_KEY).toString();
    const encryptedNewSecret = CryptoJS.AES.encrypt(config.newAppSecret, ENCRYPTION_KEY).toString();
    
    wechatConfig = {
      oldAppId: config.oldAppId,
      oldAppSecret: encryptedOldSecret,
      newAppId: config.newAppId,
      newAppSecret: encryptedNewSecret
    };
    
    // 获取并验证access_token
    const newSecret = CryptoJS.AES.decrypt(encryptedNewSecret, ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8);
    currentAccessToken = await getAccessToken(config.newAppId, newSecret);
    
    const isValid = await validateAccessToken(currentAccessToken);
    
    if (isValid) {
      sendLog('success', '微信配置成功，access_token有效');
      return { success: true };
    } else {
      sendLog('error', 'access_token验证失败');
      return { success: false, error: 'access_token验证失败' };
    }
  } catch (error: any) {
    logger.error('配置微信失败:', error);
    sendLog('error', `配置微信失败: ${error.message}`);
    return { success: false, error: error.message };
  }
});

// 验证token
ipcMain.handle('validate-token', async (_event, appId: string, secret: string) => {
  try {
    const token = await getAccessToken(appId, secret);
    const isValid = await validateAccessToken(token);
    return isValid;
  } catch (error) {
    return false;
  }
});

// 开始迁移
ipcMain.handle('start-migration', async (_event) => {
  try {
    if (!wechatConfig) {
      throw new Error('请先配置微信账号');
    }

    logger.info('开始迁移流程');
    sendLog('info', '开始获取源账号用户列表...');

    // 解密secret
    const oldSecret = CryptoJS.AES.decrypt(wechatConfig.oldAppSecret, ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8);
    const newSecret = CryptoJS.AES.decrypt(wechatConfig.newAppSecret, ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8);

    // 获取源账号的access_token
    const oldToken = await getAccessToken(wechatConfig.oldAppId, oldSecret);
    
    // 步骤1: 获取所有用户openid
    const oldOpenIds = await fetchAllUsers(oldToken, (current, total) => {
      sendProgress('fetching', current, total, '获取用户列表中');
    });

    if (oldOpenIds.length === 0) {
      sendLog('warning', '源账号没有关注用户');
      return { success: true, message: '没有需要迁移的用户' };
    }

    sendLog('success', `成功获取 ${oldOpenIds.length} 个用户`);

    // 确保新账号token有效
    if (!currentAccessToken) {
      currentAccessToken = await getAccessToken(wechatConfig.newAppId, newSecret);
    }

    // 步骤2: 转换openid
    sendLog('info', '开始转换openid...');
    const mappings = await convertOpenIds(
      currentAccessToken,
      wechatConfig.oldAppId,
      oldOpenIds,
      (current, total) => {
        sendProgress('converting', current, total, '转换openid中');
      }
    );

    if (mappings.length === 0) {
      sendLog('error', 'openid转换失败，请检查迁移审核是否通过（15天有效期）');
      return { success: false, error: '没有成功转换的openid' };
    }

    sendLog('success', `成功转换 ${mappings.length} 个openid`);

    // 步骤3: 存储到数据库
    sendLog('info', '开始保存到数据库...');
    await storeMappings(mappings);
    
    sendProgress('completed', mappings.length, oldOpenIds.length, '迁移完成');
    sendLog('success', `迁移完成！成功迁移 ${mappings.length}/${oldOpenIds.length} 个用户`);

    return { 
      success: true, 
      total: oldOpenIds.length,
      converted: mappings.length
    };
  } catch (error: any) {
    logger.error('迁移失败:', error);
    sendLog('error', `迁移失败: ${error.message}`);
    return { success: false, error: error.message };
  }
});

// 导出CSV
ipcMain.handle('export-csv', async (_event) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出映射关系',
      defaultPath: 'migration_mapping.csv',
      filters: [{ name: 'CSV Files', extensions: ['csv'] }]
    });

    if (canceled || !filePath) {
      return { success: false, error: '用户取消' };
    }

    // 从数据库读取数据
    const pool = require('./database').getPool();
    if (!pool) {
      throw new Error('数据库未连接');
    }

    const [rows] = await pool.query('SELECT new_openid, old_openid, create_time FROM bx_migration_relationship');
    
    // 转换为CSV
    const csv = Papa.unparse(rows);
    fs.writeFileSync(filePath, csv, 'utf8');

    sendLog('success', `成功导出到 ${filePath}`);
    return { success: true, filePath };
  } catch (error: any) {
    logger.error('导出CSV失败:', error);
    sendLog('error', `导出失败: ${error.message}`);
    return { success: false, error: error.message };
  }
});

// 辅助函数：发送进度
function sendProgress(stage: string, current: number, total: number, message: string) {
  if (mainWindow) {
    mainWindow.webContents.send('migration-progress', {
      stage,
      current,
      total,
      percent: total > 0 ? Math.round((current / total) * 100) : 0,
      message
    });
  }
}

// 辅助函数：发送日志
function sendLog(level: 'info' | 'success' | 'warning' | 'error', message: string) {
  if (mainWindow) {
    mainWindow.webContents.send('migration-log', {
      level,
      message,
      timestamp: new Date().toISOString()
    });
  }
}

