import React, { useState, useEffect } from 'react';
import { Tabs, Layout, Typography } from 'antd';
import { DatabaseOutlined, WechatOutlined, SyncOutlined, FileTextOutlined } from '@ant-design/icons';
import DatabaseConfig from './components/DatabaseConfig';
import WechatConfig from './components/WechatConfig';
import MigrationPanel from './components/MigrationPanel';
import LogPanel from './components/LogPanel';

const { Header, Content } = Layout;
const { Title } = Typography;

interface LogItem {
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
}

interface ProgressData {
  stage: string;
  current: number;
  total: number;
  percent: number;
  message: string;
}

function App() {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [dbConfigured, setDbConfigured] = useState(false);
  const [wechatConfigured, setWechatConfigured] = useState(false);

  useEffect(() => {
    // 确保在 Electron 环境中才监听事件
    if (window.electronAPI) {
      // 监听进度更新
      window.electronAPI.onProgress((data: ProgressData) => {
        setProgress(data);
      });

      // 监听日志
      window.electronAPI.onLog((data: LogItem) => {
        setLogs(prev => [...prev, data]);
      });
    }
  }, []);

  const items = [
    {
      key: '1',
      label: (
        <span>
          <DatabaseOutlined />
          数据库配置
        </span>
      ),
      children: <DatabaseConfig onConfigured={setDbConfigured} />
    },
    {
      key: '2',
      label: (
        <span>
          <WechatOutlined />
          微信配置
        </span>
      ),
      children: <WechatConfig onConfigured={setWechatConfigured} />
    },
    {
      key: '3',
      label: (
        <span>
          <SyncOutlined />
          开始迁移
        </span>
      ),
      children: (
        <MigrationPanel 
          progress={progress} 
          disabled={!dbConfigured || !wechatConfigured}
        />
      ),
      disabled: !dbConfigured || !wechatConfigured
    },
    {
      key: '4',
      label: (
        <span>
          <FileTextOutlined />
          日志
        </span>
      ),
      children: <LogPanel logs={logs} />
    }
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ background: '#fff', padding: '0 24px', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
          <WechatOutlined style={{ fontSize: 24, color: '#52c41a', marginRight: 12 }} />
          <Title level={3} style={{ margin: 0, color: '#262626' }}>
            微信公众号用户迁移工具
          </Title>
        </div>
      </Header>
      <Content style={{ padding: '24px', background: '#f0f2f5' }}>
        <div style={{ 
          background: '#fff', 
          borderRadius: '8px', 
          boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
          minHeight: 'calc(100vh - 112px)'
        }}>
          <Tabs 
            defaultActiveKey="1" 
            items={items}
            size="large"
            style={{ padding: '0' }}
          />
        </div>
      </Content>
    </Layout>
  );
}

export default App;

