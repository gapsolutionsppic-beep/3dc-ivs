<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

$method = method();
$id = isset($_GET['id']) ? require_int($_GET['id'], 'id') : null;

try {
  if ($method === 'GET') {
    if ($id !== null) {
      $stmt = db()->prepare('SELECT * FROM customer_items WHERE id = ?');
      $stmt->execute([$id]);
      $row = $stmt->fetch();
      if (!$row) send_error('Customer item not found', 404);
      send_json(map_customer_item($row));
    }

    $sql = 'SELECT * FROM customer_items';
    $params = [];
    if (!empty($_GET['customerCode'])) {
      $sql .= ' WHERE customer_code = ?';
      $params[] = $_GET['customerCode'];
    }
    $sql .= ' ORDER BY created_at DESC';
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $rows = array_map('map_customer_item', $stmt->fetchAll());
    send_json($rows);
  }

  if ($method === 'POST') {
    $b = json_input();
    $required = ['customerCode','itemName','printColor','parts','qtyPerSet','department'];
    foreach ($required as $k) if (!isset($b[$k]) || $b[$k] === '') send_error("Missing field: {$k}", 400);

    $stmt = db()->prepare(
      'INSERT INTO customer_items
        (customer_code,item_name,print_color,parts,qty_per_set,department,paper_length,paper_width,paper_combination)
       VALUES (?,?,?,?,?,?,?,?,?)'
    );
    $stmt->execute([
      $b['customerCode'], $b['itemName'], $b['printColor'], $b['parts'],
      (int)$b['qtyPerSet'], $b['department'],
      isset($b['paperLength']) && $b['paperLength'] !== '' ? (float)$b['paperLength'] : null,
      isset($b['paperWidth']) && $b['paperWidth'] !== '' ? (float)$b['paperWidth'] : null,
      $b['paperCombination'] ?? null,
    ]);
    $newId = (int)db()->lastInsertId();
    $stmt = db()->prepare('SELECT * FROM customer_items WHERE id = ?');
    $stmt->execute([$newId]);
    send_json(map_customer_item($stmt->fetch()), 201);
  }

  if ($method === 'PATCH' || $method === 'PUT') {
    if ($id === null) send_error('Missing id', 400);
    $b = json_input();
    $map = [
      'customerCode' => 'customer_code',
      'itemName' => 'item_name',
      'printColor' => 'print_color',
      'parts' => 'parts',
      'qtyPerSet' => 'qty_per_set',
      'department' => 'department',
      'paperLength' => 'paper_length',
      'paperWidth' => 'paper_width',
      'paperCombination' => 'paper_combination',
    ];
    $set = []; $params = [];
    foreach ($map as $apiKey => $col) {
      if (array_key_exists($apiKey, $b)) {
        $set[] = "$col = ?";
        $params[] = $b[$apiKey] === '' ? null : $b[$apiKey];
      }
    }
    if (!$set) send_error('No fields to update', 400);
    $params[] = $id;
    $stmt = db()->prepare('UPDATE customer_items SET ' . implode(',', $set) . ' WHERE id = ?');
    $stmt->execute($params);
    $stmt = db()->prepare('SELECT * FROM customer_items WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) send_error('Customer item not found', 404);
    send_json(map_customer_item($row));
  }

  if ($method === 'DELETE') {
    if ($id === null) send_error('Missing id', 400);
    $stmt = db()->prepare('DELETE FROM customer_items WHERE id = ?');
    $stmt->execute([$id]);
    http_response_code(204);
    exit;
  }

  send_error('Method not allowed', 405);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
