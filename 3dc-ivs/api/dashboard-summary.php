<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

if (method() !== 'GET') send_error('Method not allowed', 405);

try {
  $stmt = db()->query("SELECT
    COUNT(*) AS totalOrders,
    SUM(status = 'Released')   AS releasedCount,
    SUM(status = 'In-Process') AS inProcessCount,
    SUM(status = 'FG')         AS fgCount,
    SUM(status = 'No RM')      AS noRmCount
    FROM orders");
  $row = $stmt->fetch();

  send_json([
    'totalOrders'    => (int)($row['totalOrders'] ?? 0),
    'releasedCount'  => (int)($row['releasedCount'] ?? 0),
    'inProcessCount' => (int)($row['inProcessCount'] ?? 0),
    'fgCount'        => (int)($row['fgCount'] ?? 0),
    'noRmCount'      => (int)($row['noRmCount'] ?? 0),
  ]);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
