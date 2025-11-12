import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Space, Divider } from 'antd';
import { WechatOutlined, CheckCircleOutlined } from '@ant-design/icons';

interface WechatConfigProps {
  onConfigured: (configured: boolean) => void;
}

interface WechatConfigData {
  oldAppId: string;
  oldAppSecret: string;
  newAppId: string;
  newAppSecret: string;
}

const WechatConfig: React.FC<WechatConfigProps> = ({ onConfigured }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(false);

  const handleSubmit = async (values: WechatConfigData) => {
    if (!window.electronAPI) {
      message.error('请在 Electron 环境中运行此应用');
      return;
    }

    setLoading(true);
    try {
      const result = await window.electronAPI.configWechat(values);
      
      if (result.success) {
        message.success('微信配置成功！');
        setConfigured(true);
        onConfigured(true);
      } else {
        message.error(`配置失败: ${result.error}`);
        setConfigured(false);
        onConfigured(false);
      }
    } catch (error: any) {
      message.error(`配置失败: ${error.message}`);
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
            <WechatOutlined />
            <span>微信公众号配置</span>
          </Space>
        }
        extra={configured && <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 20 }} />}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Divider orientation="left">源公众号（待迁移）</Divider>
          
          <Form.Item
            label="AppID"
            name="oldAppId"
            rules={[{ required: true, message: '请输入源公众号AppID' }]}
          >
            <Input placeholder="源公众号的AppID" />
          </Form.Item>

          <Form.Item
            label="AppSecret"
            name="oldAppSecret"
            rules={[{ required: true, message: '请输入源公众号AppSecret' }]}
          >
            <Input.Password placeholder="源公众号的AppSecret" />
          </Form.Item>

          <Divider orientation="left">新公众号（迁移目标）</Divider>

          <Form.Item
            label="AppID"
            name="newAppId"
            rules={[{ required: true, message: '请输入新公众号AppID' }]}
          >
            <Input placeholder="新公众号的AppID" />
          </Form.Item>

          <Form.Item
            label="AppSecret"
            name="newAppSecret"
            rules={[{ required: true, message: '请输入新公众号AppSecret' }]}
          >
            <Input.Password placeholder="新公众号的AppSecret" />
          </Form.Item>

          <Form.Item>
            <Button 
              type="primary" 
              htmlType="submit" 
              loading={loading}
              size="large"
              block
            >
              {configured ? '重新配置' : '保存配置并验证'}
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
            微信账号已配置，access_token已获取并验证成功
          </div>
        )}

        <div style={{ 
          padding: '12px', 
          background: '#fff7e6', 
          border: '1px solid #ffd591',
          borderRadius: '4px',
          marginTop: '16px',
          fontSize: '13px'
        }}>
          <strong>⚠️ 重要提示：</strong>
          <ul style={{ marginTop: '8px', marginBottom: 0, paddingLeft: '20px' }}>
            <li>迁移API仅在账号审核通过后15天内有效</li>
            <li>超出15天窗口期将无法转换openid</li>
            <li>请确保已完成公众号迁移审核</li>
            <li>AppSecret将加密存储，不会明文保存</li>
          </ul>
        </div>
      </Card>
    </div>
  );
};

export default WechatConfig;

