import React, { useState } from 'react';
import { Card, Button, Progress, Space, Statistic, Row, Col, Alert, message } from 'antd';
import { 
  SyncOutlined, 
  CheckCircleOutlined, 
  DownloadOutlined,
  RocketOutlined 
} from '@ant-design/icons';

interface ProgressData {
  stage: string;
  current: number;
  total: number;
  percent: number;
  message: string;
}

interface MigrationPanelProps {
  progress: ProgressData | null;
  disabled: boolean;
}

const MigrationPanel: React.FC<MigrationPanelProps> = ({ progress, disabled }) => {
  const [migrating, setMigrating] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleStartMigration = async () => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    setMigrating(true);
    setCompleted(false);
    setResult(null);

    try {
      const result = await window.electronAPI.startMigration();
      
      if (result.success) {
        message.success('迁移完成！');
        setCompleted(true);
        setResult(result);
      } else {
        message.error(`迁移失败: ${result.error}`);
      }
    } catch (error: any) {
      message.error(`迁移失败: ${error.message}`);
    } finally {
      setMigrating(false);
    }
  };

  const handleExport = async () => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    try {
      const result = await window.electronAPI.exportCsv();
      if (result.success) {
        message.success(`已导出到: ${result.filePath}`);
      } else {
        message.error(`导出失败: ${result.error}`);
      }
    } catch (error: any) {
      message.error(`导出失败: ${error.message}`);
    }
  };

  const getStageText = (stage: string) => {
    switch (stage) {
      case 'fetching': return '正在获取用户列表';
      case 'converting': return '正在转换openid';
      case 'completed': return '迁移完成';
      default: return '准备中';
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card 
        title={
          <Space>
            <SyncOutlined spin={migrating} />
            <span>用户迁移</span>
          </Space>
        }
      >
        {disabled && (
          <Alert
            message="请先完成数据库和微信配置"
            type="warning"
            showIcon
            style={{ marginBottom: '24px' }}
          />
        )}

        {!migrating && !completed && (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <RocketOutlined style={{ fontSize: 64, color: '#1890ff', marginBottom: 24 }} />
            <div style={{ fontSize: 16, marginBottom: 24, color: '#666' }}>
              点击下方按钮开始迁移流程
            </div>
            <Button
              type="primary"
              size="large"
              icon={<SyncOutlined />}
              onClick={handleStartMigration}
              disabled={disabled}
              style={{ height: 48, fontSize: 16, padding: '0 48px' }}
            >
              开始迁移
            </Button>
          </div>
        )}

        {migrating && progress && (
          <div style={{ padding: '20px 0' }}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ 
                fontSize: 16, 
                fontWeight: 500, 
                marginBottom: 16,
                textAlign: 'center'
              }}>
                {getStageText(progress.stage)}
              </div>
              <Progress
                percent={progress.percent}
                status="active"
                strokeColor={{
                  '0%': '#108ee9',
                  '100%': '#87d068',
                }}
              />
              <div style={{ 
                textAlign: 'center', 
                marginTop: 8, 
                color: '#666',
                fontSize: 14
              }}>
                {progress.current} / {progress.total}
              </div>
            </div>

            <Alert
              message={progress.message}
              type="info"
              showIcon
            />
          </div>
        )}

        {completed && result && (
          <div>
            <div style={{ 
              textAlign: 'center', 
              padding: '40px 0 20px',
              borderBottom: '1px solid #f0f0f0'
            }}>
              <CheckCircleOutlined 
                style={{ fontSize: 64, color: '#52c41a', marginBottom: 16 }} 
              />
              <div style={{ fontSize: 20, fontWeight: 500, color: '#52c41a' }}>
                迁移完成！
              </div>
            </div>

            <Row gutter={16} style={{ marginTop: 24 }}>
              <Col span={12}>
                <Card>
                  <Statistic
                    title="总用户数"
                    value={result.total}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={12}>
                <Card>
                  <Statistic
                    title="成功转换"
                    value={result.converted}
                    valueStyle={{ color: '#52c41a' }}
                    suffix={`/ ${result.total}`}
                  />
                </Card>
              </Col>
            </Row>

            <div style={{ marginTop: 24, textAlign: 'center' }}>
              <Space size="large">
                <Button
                  type="primary"
                  icon={<DownloadOutlined />}
                  onClick={handleExport}
                  size="large"
                >
                  导出CSV
                </Button>
                <Button
                  icon={<SyncOutlined />}
                  onClick={() => {
                    setCompleted(false);
                    setResult(null);
                  }}
                  size="large"
                >
                  再次迁移
                </Button>
              </Space>
            </div>
          </div>
        )}
      </Card>

      <Alert
        message="迁移说明"
        description={
          <ul style={{ marginTop: 8, marginBottom: 0, paddingLeft: 20 }}>
            <li>迁移过程会自动获取源账号的所有关注用户</li>
            <li>系统会批量调用微信API转换openid（每批100个）</li>
            <li>转换后的映射关系会自动保存到数据库</li>
            <li>整个过程可能需要几分钟到几十分钟，取决于用户数量</li>
            <li>请保持网络连接稳定，不要关闭应用</li>
          </ul>
        }
        type="info"
        showIcon
        style={{ marginTop: 24 }}
      />
    </div>
  );
};

export default MigrationPanel;

