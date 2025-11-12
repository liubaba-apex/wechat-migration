import axios from 'axios';
import { logger } from './logger';

let accessToken: string = '';
let tokenExpireTime: number = 0;

export interface WechatConfig {
  oldAppId: string;
  oldAppSecret: string;
  newAppId: string;
  newAppSecret: string;
}

// 获取access_token
export async function getAccessToken(appId: string, secret: string): Promise<string> {
  try {
    const { data } = await axios.get(
      `https://api.weixin.qq.com/cgi-bin/token`,
      {
        params: {
          grant_type: 'client_credential',
          appid: appId,
          secret: secret
        }
      }
    );

    if (data.errcode) {
      throw new Error(`获取token失败: ${data.errmsg} (errcode: ${data.errcode})`);
    }

    logger.info('获取access_token成功');
    accessToken = data.access_token;
    tokenExpireTime = Date.now() + (data.expires_in - 300) * 1000; // 提前5分钟刷新

    return data.access_token;
  } catch (error: any) {
    logger.error('获取access_token失败:', error);
    throw error;
  }
}

// 获取所有关注用户的openid列表
export async function fetchAllUsers(
  accessToken: string,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  let nextOpenId = '';
  const users: string[] = [];
  let totalCount = 0;

  try {
    do {
      const { data } = await axios.get(
        `https://api.weixin.qq.com/cgi-bin/user/get`,
        {
          params: {
            access_token: accessToken,
            next_openid: nextOpenId
          }
        }
      );

      if (data.errcode) {
        throw new Error(`获取用户列表失败: ${data.errmsg} (errcode: ${data.errcode})`);
      }

      const openids = data.data?.openid || [];
      users.push(...openids);
      
      if (totalCount === 0) {
        totalCount = data.total || users.length;
      }

      nextOpenId = data.next_openid || '';
      
      logger.info(`已获取 ${users.length}/${totalCount} 个用户`);
      if (onProgress) {
        onProgress(users.length, totalCount);
      }

      // 限流，避免触发微信API限制
      if (nextOpenId) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    } while (nextOpenId);

    logger.info(`共获取 ${users.length} 个用户openid`);
    return users;
  } catch (error: any) {
    logger.error('获取用户列表失败:', error);
    throw error;
  }
}

// 将数组分块
function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// 批量转换openid
export async function convertOpenIds(
  accessToken: string,
  fromAppId: string,
  oldOpenIds: string[],
  onProgress?: (current: number, total: number) => void
): Promise<{ old: string; new: string }[]> {
  const batches = chunk(oldOpenIds, 100); // 每批100个
  const mappings: { old: string; new: string }[] = [];
  let processed = 0;

  try {
    for (const batch of batches) {
      const { data } = await axios.post(
        `https://api.weixin.qq.com/cgi-bin/changeopenid?access_token=${accessToken}`,
        {
          from_appid: fromAppId,
          openid_list: batch
        }
      );

      if (data.errcode) {
        logger.error(`转换openid失败: ${data.errmsg} (errcode: ${data.errcode})`);
        // 继续处理其他批次
        processed += batch.length;
        if (onProgress) {
          onProgress(processed, oldOpenIds.length);
        }
        continue;
      }

      // 处理结果
      data.result_list?.forEach((item: any, i: number) => {
        if (item.err_msg === 'ok') {
          mappings.push({ old: batch[i], new: item.new_openid });
        } else {
          logger.warn(`openid转换失败: ${batch[i]} - ${item.err_msg}`);
        }
      });

      processed += batch.length;
      logger.info(`已转换 ${processed}/${oldOpenIds.length} 个openid`);
      
      if (onProgress) {
        onProgress(processed, oldOpenIds.length);
      }

      // 限流
      if (processed < oldOpenIds.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    logger.info(`共转换成功 ${mappings.length}/${oldOpenIds.length} 个openid`);
    return mappings;
  } catch (error: any) {
    logger.error('转换openid失败:', error);
    throw error;
  }
}

// 验证access_token是否有效
export async function validateAccessToken(token: string): Promise<boolean> {
  try {
    const { data } = await axios.get(
      `https://api.weixin.qq.com/cgi-bin/getcallbackip?access_token=${token}`
    );
    return !data.errcode;
  } catch (error) {
    return false;
  }
}

