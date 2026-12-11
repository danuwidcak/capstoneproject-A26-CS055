async function hasColumn(connection, dbName, tableName, columnName) {
  const [[result]] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, tableName, columnName]
  );
  return Number(result.count) > 0;
}

async function hasIndex(connection, dbName, tableName, indexName) {
  const [[result]] = await connection.query(
    `SELECT COUNT(*) AS count
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [dbName, tableName, indexName]
  );
  return Number(result.count) > 0;
}

export async function ensureDatabaseMigrations(connection, dbName) {
  if (!await hasColumn(connection, dbName, 'menus', 'stok_umum')) {
    await connection.query(
      'ALTER TABLE menus ADD COLUMN stok_umum INT UNSIGNED NOT NULL DEFAULT 0 AFTER available'
    );
  }
  if (!await hasColumn(connection, dbName, 'orders', 'source')) {
    await connection.query(
      "ALTER TABLE orders ADD COLUMN source VARCHAR(30) NOT NULL DEFAULT 'live' AFTER total_amount"
    );
  }
  if (!await hasIndex(connection, dbName, 'orders', 'idx_orders_source')) {
    await connection.query('ALTER TABLE orders ADD KEY idx_orders_source (source)');
  }
  if (!await hasColumn(connection, dbName, 'orders', 'source_order_id')) {
    await connection.query(
      'ALTER TABLE orders ADD COLUMN source_order_id BIGINT UNSIGNED NULL AFTER source'
    );
  }
}
