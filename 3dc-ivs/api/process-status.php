<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

$method = method();
$id = isset($_GET['id']) ? require_int($_GET['id'], 'id') : null;

try {
  if ($method === 'GET') {
    $sql = 'SELECT * FROM process_status';
    $params = [];
    if (!empty($_GET['department'])) {
      $sql .= ' WHERE department = ?';
      $params[] = $_GET['department'];
    }
    $sql .= ' ORDER BY created_at ASC';
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    // Hide finished items more than 1 month old
    $cutoff = strtotime('-1 month');
    $rows = array_filter($rows, function ($r) use ($cutoff) {
      if (!(int)$r['is_finished']) return true;
      if ($r['finished_at'] && strtotime($r['finished_at']) > $cutoff) return true;
      return false;
    });
    send_json(array_values(array_map('map_process_status', $rows)));
  }

  if ($method === 'PATCH' || $method === 'PUT') {
    if ($id === null) send_error('Missing id', 400);
    $b = json_input();

    $stmt = db()->prepare('SELECT * FROM process_status WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) send_error('Process status not found', 404);

    $map = [
      'release'  => 'release_qty',
      'process1' => 'process1',
      'process2' => 'process2',
      'process3' => 'process3',
      'process4' => 'process4',
      'remarks'  => 'remarks',
    ];
    $set = []; $params = [];
    foreach ($map as $apiKey => $col) {
      if (array_key_exists($apiKey, $b)) {
        $set[] = "$col = ?";
        $params[] = ($apiKey === 'remarks') ? (string)$b[$apiKey] : (int)$b[$apiKey];
      }
    }

    $newRelease = $b['release']  ?? (int)$existing['release_qty'];
    $newP1      = $b['process1'] ?? (int)$existing['process1'];
    $newP2      = $b['process2'] ?? (int)$existing['process2'];
    $newP3      = $b['process3'] ?? (int)$existing['process3'];
    $newP4      = $b['process4'] ?? ($existing['process4'] !== null ? (int)$existing['process4'] : null);

    $qtyNeeded  = (int)$existing['qty_needed'];
    $hasP4      = $existing['process4_name'] !== null && $existing['process4_name'] !== '';
    $lastDone   = $hasP4 ? (($newP4 ?? 0) >= $qtyNeeded) : ($newP3 >= $qtyNeeded);

    if ($lastDone && !(int)$existing['is_finished']) {
      $now = date('Y-m-d H:i:s');
      $set[] = 'is_finished = ?'; $params[] = 1;
      $set[] = 'finished_at = ?'; $params[] = $now;

      $u = db()->prepare('UPDATE orders SET status = ?, completed_at = ? WHERE id = ?');
      $u->execute(['FG', $now, (int)$existing['order_id']]);
    }

    if (!$set) send_error('No fields to update', 400);
    $params[] = $id;
    $stmt = db()->prepare('UPDATE process_status SET ' . implode(',', $set) . ' WHERE id = ?');
    $stmt->execute($params);

    $stmt = db()->prepare('SELECT * FROM process_status WHERE id = ?');
    $stmt->execute([$id]);
    send_json(map_process_status($stmt->fetch()));
  }

  send_error('Method not allowed', 405);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
