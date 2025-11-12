import mysql from 'mysql2/promise';
import { logger } from './logger';

let pool: mysql.Pool | null = null;

export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export async function initDatabase(config: DatabaseConfig): Promise<{ success: boolean; error?: string }> {
  try {
    // 创建连接池
    pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    // 测试连接
    await pool.query('SELECT 1');
    logger.info('数据库连接成功');

    // 创建表
    await createTableIfNotExists();
    logger.info('数据库表创建完成');

    return { success: true };
  } catch (error: any) {
    logger.error('数据库连接失败:', error);
    return { success: false, error: error.message };
  }
}

async function createTableIfNotExists(): Promise<void> {
  if (!pool) throw new Error('数据库连接未初始化');

  const sql = `CREATE TABLE IF NOT EXISTS bx_migration_relationship (
    new_openid varchar(64) NOT NULL,
    old_openid varchar(64) NOT NULL,
    create_time timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (new_openid),
    KEY index_old_openid (old_openid)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;`;

  await pool.execute(sql);
}

export async function storeMappings(mappings: { old: string; new: string }[]): Promise<void> {
  if (!pool) throw new Error('数据库连接未初始化');

  for (const { old, new: newId } of mappings) {
    try {
      // 场景1: 检查是否存在从A迁移到B(old)的记录
      // 即查询表中是否有 new_openid = old 的记录
      const [existingRows]: any = await pool.execute(
        'SELECT old_openid FROM bx_migration_relationship WHERE new_openid = ?',
        [old]
      );

      if (existingRows && existingRows.length > 0) {
        // 场景1: 之前从A迁移到B，现在从B迁移到C
        // 更新记录，将 new_openid 从 B 改为 C
        const originalOldOpenId = existingRows[0].old_openid;
        await pool.execute(
          'UPDATE bx_migration_relationship SET new_openid = ? WHERE new_openid = ?',
          [newId, old]
        );
        logger.info(`更新迁移记录: ${originalOldOpenId} -> ${old} -> ${newId}`);
      } else {
        // 场景2: 新用户，直接插入迁移关系
        await pool.execute(
          'INSERT IGNORE INTO bx_migration_relationship (new_openid, old_openid) VALUES (?, ?)',
          [newId, old]
        );
        logger.info(`新增迁移记录: ${old} -> ${newId}`);
      }
    } catch (error: any) {
      logger.error(`存储映射失败 ${old} -> ${newId}:`, error.message);
    }
  }
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('数据库连接已关闭');
  }
}

export function getPool(): mysql.Pool | null {
  return pool;
}

// 查询已迁移的用户数量
export async function getMigratedCount(): Promise<number> {
  if (!pool) throw new Error('数据库连接未初始化');
  
  const [rows]: any = await pool.query('SELECT COUNT(*) as count FROM bx_migration_relationship');
  return rows[0]?.count || 0;
}

// 检查指定的旧openid是否已迁移
export async function checkMigratedOpenIds(oldOpenIds: string[]): Promise<Set<string>> {
  if (!pool) throw new Error('数据库连接未初始化');
  if (oldOpenIds.length === 0) return new Set();
  
  // 分批查询，避免SQL语句过长
  const batchSize = 1000;
  const migratedSet = new Set<string>();
  
  for (let i = 0; i < oldOpenIds.length; i += batchSize) {
    const batch = oldOpenIds.slice(i, i + batchSize);
    const placeholders = batch.map(() => '?').join(',');
    const sql = `SELECT old_openid FROM bx_migration_relationship WHERE old_openid IN (${placeholders})`;
    
    const [rows]: any = await pool.query(sql, batch);
    rows.forEach((row: any) => migratedSet.add(row.old_openid));
  }
  
  return migratedSet;
}

// 获取迁移统计信息
export async function getMigrationStats(): Promise<{
  total: number;
  latestMigrationTime: string | null;
}> {
  if (!pool) throw new Error('数据库连接未初始化');
  
  const [rows]: any = await pool.query(`
    SELECT 
      COUNT(*) as total,
      MAX(create_time) as latest_migration_time
    FROM bx_migration_relationship
  `);
  
  return {
    total: rows[0]?.total || 0,
    latestMigrationTime: rows[0]?.latest_migration_time || null
  };
}

