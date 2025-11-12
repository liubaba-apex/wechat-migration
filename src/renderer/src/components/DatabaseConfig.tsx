import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Space, InputNumber } from 'antd';
import { DatabaseOutlined, CheckCircleOutlined } from '@ant-design/icons';

interface DatabaseConfigProps {
  onConfigured: (configured: boolean) => void;
}

interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

const DatabaseConfig: React.FC<DatabaseConfigProps> = ({ onConfigured }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(false);

  const handleSubmit = async (values: DbConfig) => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    setLoading(true);
    try {
      const result = await window.electronAPI.configDatabase(values);
      
      if (result.success) {
        message.success('数据库连接成功！');
        setConfigured(true);
        onConfigured(true);
      } else {
        message.error(`连接失败: ${result.error}`);
        setConfigured(false);
        onConfigured(false);
      }
    } catch (error: any) {
      message.error(`连接失败: ${error.message}`);
      setConfigured(false);
      onConfigured(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card 
        title={
          <Space>
            <DatabaseOutlined />
            <span>MySQL数据库配置</span>
          </Space>
        }
        extra={configured && <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 20 }} />}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            host: 'localhost',
            port: 3306,
            database: 'chatpay-yixia.ai'
          }}
        >
          <Form.Item
            label="主机地址"
            name="host"
            rules={[{ required: true, message: '请输入主机地址' }]}
          >
            <Input placeholder="例如: localhost 或 127.0.0.1" />
          </Form.Item>

          <Form.Item
            label="端口"
            name="port"
            rules={[{ required: true, message: '请输入端口号' }]}
          >
            <InputNumber 
              style={{ width: '100%' }}
              min={1}
              max={65535}
              placeholder="默认: 3306"
            />
          </Form.Item>

          <Form.Item
            label="用户名"
            name="user"
            rules={[{ required: true, message: '请输入用户名' }]}
          >
            <Input placeholder="MySQL用户名" />
          </Form.Item>

          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password placeholder="MySQL密码" />
          </Form.Item>

          <Form.Item
            label="数据库名"
            name="database"
            rules={[{ required: true, message: '请输入数据库名' }]}
          >
            <Input placeholder="例如: chatpay-yixia.ai" />
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading}
              size="large"
              block
            >
              {configured ? '重新连接' : '测试连接并创建表'}
            </Button>
          </Form.Item>
        </Form>

        {configured && (
          <div style={{ 
            padding: '12px', 
            background: '#f6ffed', 
            border: '1px solid #b7eb8f',
            borderRadius: '4px',
            marginTop: '16px'
          }}>
            <CheckCircleOutlined style={{ color: '#52c41a', marginRight: '8px' }} />
            数据库已连接，表 <code>bx_migration_relationship</code> 已准备就绪
          </div>
        )}
      </Card>
    </div>
  );
};

export default DatabaseConfig;

