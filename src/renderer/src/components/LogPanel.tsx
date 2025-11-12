import React, { useRef, useEffect } from 'react';
import { Card, Empty, Button } from 'antd';
import { FileTextOutlined, ClearOutlined } from '@ant-design/icons';

interface LogItem {
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
  timestamp: string;
}

interface LogPanelProps {
  logs: LogItem[];
}

const LogPanel: React.FC<LogPanelProps> = ({ logs }) => {
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 自动滚动到底部
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { 
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card 
        title={
          <span>
            <FileTextOutlined style={{ marginRight: 8 }} />
            运行日志
          </span>
        }
        extra={
          logs.length > 0 && (
            <Button 
              size="small" 
              icon={<ClearOutlined />}
              onClick={() => window.location.reload()}
            >
              清空
            </Button>
          )
        }
      >
        {logs.length === 0 ? (
          <Empty 
            description="暂无日志" 
            style={{ padding: '40px 0' }}
          />
        ) : (
          <div className="log-container">
            {logs.map((log, index) => (
              <div key={index} className={`log-item ${log.level}`}>
                <span className="log-timestamp">
                  {formatTime(log.timestamp)}
                </span>
                <span>{log.message}</span>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        )}
      </Card>

      <Card 
        title="日志说明"
        style={{ marginTop: 16 }}
        size="small"
      >
        <div style={{ fontSize: 13, color: '#666' }}>
          <p><strong>日志级别：</strong></p>
          <ul style={{ paddingLeft: 20, marginBottom: 0 }}>
            <li><span style={{ color: '#0050b3' }}>●</span> 信息 - 一般操作信息</li>
            <li><span style={{ color: '#389e0d' }}>●</span> 成功 - 操作成功完成</li>
            <li><span style={{ color: '#ad6800' }}>●</span> 警告 - 需要注意的情况</li>
            <li><span style={{ color: '#a8071a' }}>●</span> 错误 - 操作失败或异常</li>
          </ul>
          <p style={{ marginTop: 12, marginBottom: 0 }}>
            详细日志文件保存在应用数据目录中，可用于调试和问题排查。
          </p>
        </div>
      </Card>
    </div>
  );
};

export default LogPanel;

