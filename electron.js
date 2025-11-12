// Electron 主进程入口（用于开发环境）
const { app, BrowserWindow } = require('electron');
const path = require('path');

// 设置环境变量
process.env.NODE_ENV = process.env.NODE_ENV || 'development';

// 加载编译后的主进程代码
require('./dist/main');

