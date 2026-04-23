<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

if (method() !== 'GET') send_error('Method not allowed', 405);

try {
  $stmt = db()->query('SELECT DISTINCT customer_code FROM customer_items ORDER BY customer_code');
  $codes = array_map(static fn($r) => $r['customer_code'], $stmt->fetchAll());
  send_json($codes);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
