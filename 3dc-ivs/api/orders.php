<?php
require_once __DIR__ . '/_bootstrap.php';
require_auth();

$method = method();
$id = isset($_GET['id']) ? require_int($_GET['id'], 'id') : null;

try {
  if ($method === 'GET') {
    if ($id !== null) {
      $stmt = db()->prepare('SELECT * FROM orders WHERE id = ?');
      $stmt->execute([$id]);
      $row = $stmt->fetch();
      if (!$row) send_error('Order not found', 404);
      send_json(map_order($row));
    }
    $sql = 'SELECT * FROM orders';
    $params = [];
    if (!empty($_GET['status'])) {
      $sql .= ' WHERE status = ?';
      $params[] = $_GET['status'];
    }
    $sql .= ' ORDER BY created_at DESC';
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $rows = array_map('map_order', $stmt->fetchAll());
    send_json($rows);
  }

  if ($method === 'POST') {
    $b = json_input();
    foreach (['customerItemId','customerCode','orderQty','deadline'] as $k) {
      if (!isset($b[$k]) || $b[$k] === '') send_error("Missing field: {$k}", 400);
    }

    $stmt = db()->prepare('SELECT * FROM customer_items WHERE id = ?');
    $stmt->execute([(int)$b['customerItemId']]);
    $item = $stmt->fetch();
    if (!$item) send_error('Customer item not found', 404);

    $department = get_department_for_part($item['parts']);
    $category = $item['parts'];
    $deadline = date('Y-m-d H:i:s', strtotime($b['deadline']));

    db()->beginTransaction();
    try {
      $stmt = db()->prepare(
        'INSERT INTO orders
          (customer_code,item_name,category,order_qty,department,status,deadline,remarks,paper_length,paper_width,paper_combination)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)'
      );
      $stmt->execute([
        $b['customerCode'], $item['item_name'], $category,
        (int)$b['orderQty'], $department, 'Released', $deadline,
        $b['remarks'] ?? '',
        $item['paper_length'], $item['paper_width'], $item['paper_combination'],
      ]);
      $orderId = (int)db()->lastInsertId();

      $qtyNeeded = (int)$b['orderQty'] * (int)$item['qty_per_set'];

      $stmt = db()->prepare(
        'INSERT INTO order_parts (order_id,part_name,qty_needed,department) VALUES (?,?,?,?)'
      );
      $stmt->execute([$orderId, $item['parts'], $qtyNeeded, $department]);
      $orderPartId = (int)db()->lastInsertId();

      $steps = get_process_steps($department);
      $p4Name = $steps[3] ?? null;
      $p4Val = $p4Name !== null ? 0 : null;

      $stmt = db()->prepare(
        'INSERT INTO process_status
          (order_part_id,order_id,customer_code,item_name,part_name,department,qty_needed,
           release_qty,process1,process1_name,process2,process2_name,process3,process3_name,
           process4,process4_name,remarks,is_finished)
         VALUES (?,?,?,?,?,?,?,0,0,?,0,?,0,?,?,?,"",0)'
      );
      $stmt->execute([
        $orderPartId, $orderId, $b['customerCode'], $item['item_name'],
        $item['parts'], $department, $qtyNeeded,
        $steps[0], $steps[1], $steps[2], $p4Val, $p4Name,
      ]);

      db()->commit();
    } catch (Throwable $e) {
      db()->rollBack();
      throw $e;
    }

    $stmt = db()->prepare('SELECT * FROM orders WHERE id = ?');
    $stmt->execute([$orderId]);
    send_json(map_order($stmt->fetch()), 201);
  }

  if ($method === 'PATCH' || $method === 'PUT') {
    if ($id === null) send_error('Missing id', 400);
    $b = json_input();
    $set = []; $params = [];
    if (array_key_exists('orderQty', $b)) { $set[] = 'order_qty = ?'; $params[] = (int)$b['orderQty']; }
    if (array_key_exists('status', $b))   { $set[] = 'status = ?';    $params[] = $b['status']; }
    if (array_key_exists('deadline', $b)) { $set[] = 'deadline = ?';  $params[] = date('Y-m-d H:i:s', strtotime($b['deadline'])); }
    if (array_key_exists('remarks', $b))  { $set[] = 'remarks = ?';   $params[] = $b['remarks']; }
    if (isset($b['status']) && $b['status'] === 'FG') {
      $set[] = 'completed_at = ?'; $params[] = date('Y-m-d H:i:s');
    }
    if (!$set) send_error('No fields to update', 400);
    $params[] = $id;
    $stmt = db()->prepare('UPDATE orders SET ' . implode(',', $set) . ' WHERE id = ?');
    $stmt->execute($params);
    $stmt = db()->prepare('SELECT * FROM orders WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) send_error('Order not found', 404);
    send_json(map_order($row));
  }

  if ($method === 'DELETE') {
    if ($id === null) send_error('Missing id', 400);
    $stmt = db()->prepare('DELETE FROM orders WHERE id = ?');
    $stmt->execute([$id]);
    http_response_code(204);
    exit;
  }

  send_error('Method not allowed', 405);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
