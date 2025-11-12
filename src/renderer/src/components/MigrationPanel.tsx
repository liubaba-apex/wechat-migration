import React, { useState } from 'react';
import { Card, Button, Progress, Space, Statistic, Row, Col, Alert, message, Descriptions, Tag } from 'antd';
import { 
  SyncOutlined, 
  CheckCircleOutlined, 
  DownloadOutlined,
  RocketOutlined,
  SearchOutlined,
  ClockCircleOutlined,
  UserOutlined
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
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<any>(null);
  const [migrating, setMigrating] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handlePreCheck = async () => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    setChecking(true);
    setCheckResult(null);

    try {
      const result = await window.electronAPI.preCheckMigration();
      
      if (result.success) {
        message.success('预检查完成！');
        setCheckResult(result);
      } else {
        message.error(`预检查失败: ${result.error}`);
      }
    } catch (error: any) {
      message.error(`预检查失败: ${error.message}`);
    } finally {
      setChecking(false);
    }
  };

  const handleStartMigration = async () => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    setMigrating(true);
    setCompleted(false);
    setResult(null);

    try {
      // 增量迁移，默认跳过已迁移的用户
      const result = await window.electronAPI.startMigration({ skipMigrated: true });
      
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
      case 'checking': return '正在检查';
      case 'fetching': return '正在获取用户列表';
      case 'converting': return '正在转换openid';
      case 'completed': return '迁移完成';
      default: return '准备中';
    }
  };

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${minutes}分${secs}秒` : `${minutes}分钟`;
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

        {!migrating && !completed && !checkResult && (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <SearchOutlined style={{ fontSize: 64, color: '#1890ff', marginBottom: 24 }} />
            <div style={{ fontSize: 16, marginBottom: 24, color: '#666' }}>
              建议先进行预检查，了解迁移情况
            </div>
            <Space size="large">
              <Button
                type="primary"
                size="large"
                icon={<SearchOutlined />}
                onClick={handlePreCheck}
                disabled={disabled}
                loading={checking}
                style={{ height: 48, fontSize: 16, padding: '0 48px' }}
              >
                预检查
              </Button>
              <Button
                size="large"
                icon={<RocketOutlined />}
                onClick={handleStartMigration}
                disabled={disabled}
                style={{ height: 48, fontSize: 16, padding: '0 48px' }}
              >
                直接迁移
              </Button>
            </Space>
          </div>
        )}

        {!migrating && !completed && checkResult && (
          <div>
            <Alert
              message="预检查完成"
              description="以下是迁移情况统计"
              type="success"
              showIcon
              style={{ marginBottom: 24 }}
            />

            <Card style={{ marginBottom: 24 }}>
              <Descriptions column={2} bordered>
                <Descriptions.Item label="总用户数">
                  <Space>
                    <UserOutlined style={{ color: '#1890ff' }} />
                    <strong style={{ fontSize: 18 }}>{checkResult.totalUsers}</strong>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="已迁移用户">
                  <Space>
                    <CheckCircleOutlined style={{ color: '#52c41a' }} />
                    <strong style={{ fontSize: 18, color: '#52c41a' }}>{checkResult.migratedUsers}</strong>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="待迁移用户">
                  <Space>
                    <SyncOutlined style={{ color: '#ff9800' }} />
                    <strong style={{ fontSize: 18, color: '#ff9800' }}>{checkResult.pendingUsers}</strong>
                  </Space>
                </Descriptions.Item>
                <Descriptions.Item label="预计耗时">
                  <Space>
                    <ClockCircleOutlined style={{ color: '#722ed1' }} />
                    <strong style={{ fontSize: 18 }}>{formatTime(checkResult.estimatedTime)}</strong>
                  </Space>
                </Descriptions.Item>
                {checkResult.latestMigrationTime && (
                  <Descriptions.Item label="上次迁移时间" span={2}>
                    {new Date(checkResult.latestMigrationTime).toLocaleString('zh-CN')}
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>

            {checkResult.pendingUsers === 0 ? (
              <Alert
                message="所有用户已迁移完成"
                description="数据库中已包含所有用户的迁移记录，无需再次迁移。"
                type="info"
                showIcon
                style={{ marginBottom: 24 }}
              />
            ) : (
              <Alert
                message={`还有 ${checkResult.pendingUsers} 个用户待迁移`}
                description={
                  <div>
                    <div>系统将自动跳过已迁移的用户，仅迁移剩余用户。</div>
                    <div>预计需要 {formatTime(checkResult.estimatedTime)}。</div>
                  </div>
                }
                type="warning"
                showIcon
                style={{ marginBottom: 24 }}
              />
            )}

            <div style={{ textAlign: 'center' }}>
              <Space size="large">
                <Button
                  type="primary"
                  size="large"
                  icon={<SyncOutlined />}
                  onClick={handleStartMigration}
                  disabled={checkResult.pendingUsers === 0}
                  style={{ height: 48, fontSize: 16, padding: '0 48px' }}
                >
                  开始迁移 ({checkResult.pendingUsers} 个用户)
                </Button>
                <Button
                  size="large"
                  onClick={() => setCheckResult(null)}
                  style={{ height: 48, fontSize: 16, padding: '0 32px' }}
                >
                  重新检查
                </Button>
              </Space>
            </div>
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
              <Col span={8}>
                <Card>
                  <Statistic
                    title="总用户数"
                    value={result.total}
                    valueStyle={{ color: '#1890ff' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card>
                  <Statistic
                    title="本次迁移"
                    value={result.converted}
                    valueStyle={{ color: '#52c41a' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card>
                  <Statistic
                    title="跳过重复"
                    value={result.skipped || 0}
                    valueStyle={{ color: '#999' }}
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
            <li><strong>预检查功能</strong>：建议先进行预检查，了解已迁移和待迁移的用户数量</li>
            <li><strong>增量迁移</strong>：系统会自动跳过已迁移的用户，避免重复迁移</li>
            <li><strong>批量处理</strong>：微信API每批转换100个用户，每批间隔0.5秒</li>
            <li><strong>数据安全</strong>：映射关系自动保存到数据库，支持断点续传</li>
            <li><strong>大量用户</strong>：如有几十万用户，预计每10万用户约需8-10分钟</li>
            <li><strong>注意事项</strong>：请保持网络连接稳定，不要关闭应用</li>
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

