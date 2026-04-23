<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

if (method() !== 'GET') send_error('Method not allowed', 405);

try {
  $stmt = db()->query('SELECT * FROM orders ORDER BY deadline ASC');
  $orders = $stmt->fetchAll();

  $psStmt = db()->prepare('SELECT * FROM process_status WHERE order_id = ?');

  $result = [];
  foreach ($orders as $o) {
    $psStmt->execute([(int)$o['id']]);
    $processes = $psStmt->fetchAll();

    $progress = 'No process data';
    if (!empty($processes)) {
      $p = $processes[0];
      $needed = (int)$p['qty_needed'];
      $steps = [
        (int)$p['release_qty'],
        (int)$p['process1'],
        (int)$p['process2'],
        (int)$p['process3'],
      ];
      if ($p['process4_name'] !== null && $p['process4_name'] !== '' && $p['process4'] !== null) {
        $steps[] = (int)$p['process4'];
      }
      $completed = 0;
      foreach ($steps as $qty) if ($qty >= $needed) $completed++;
      $progress = "{$completed}/" . count($steps) . ' steps completed';
    }

    $result[] = [
      'id' => (int)$o['id'],
      'customerCode' => $o['customer_code'],
      'itemName' => $o['item_name'],
      'category' => $o['category'],
      'orderQty' => (int)$o['order_qty'],
      'department' => $o['department'],
      'status' => $o['status'],
      'deadline' => format_dt($o['deadline']),
      'remarks' => $o['remarks'] ?? '',
      'completedAt' => format_dt($o['completed_at']),
      'processProgress' => $progress,
    ];
  }
  send_json($result);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
