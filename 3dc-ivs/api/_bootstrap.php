<?php
// Shared bootstrap: DB connection, JSON helpers, request helpers.
require_once __DIR__ . '/../config.php';

if (session_status() === PHP_SESSION_NONE) {
  session_start();
}

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-HTTP-Method-Override');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit;
}

function require_auth(): void {
  if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['error' => 'Not authenticated']);
    exit;
  }
}

function current_role(): string {
  return $_SESSION['role'] ?? 'user';
}

function require_superadmin(): void {
  require_auth();
  if (current_role() !== 'superadmin') {
    http_response_code(403);
    echo json_encode(['error' => 'Superadmin permission required']);
    exit;
  }
}

function db(): PDO {
  static $pdo = null;
  if ($pdo === null) {
    $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    try {
      $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
      ]);
    } catch (PDOException $e) {
      http_response_code(500);
      $msg = $e->getMessage();
      $hint = '';
      // 1049 = unknown database, 1045 = access denied, 2002 = can't connect
      if (str_contains($msg, '1049')) {
        $hint = " — The database '" . DB_NAME . "' does not exist yet. Open install.php in your browser to create it.";
      } elseif (str_contains($msg, '2002') || str_contains($msg, "Can't connect")) {
        $hint = ' — MySQL server is not reachable. Make sure MySQL is started in the XAMPP Control Panel.';
      } elseif (str_contains($msg, '1045')) {
        $hint = ' — Wrong MySQL username/password. Check the credentials in config.php.';
      }
      echo json_encode(['error' => 'Database connection failed: ' . $msg . $hint]);
      exit;
    }
  }
  return $pdo;
}

function json_input(): array {
  $raw = file_get_contents('php://input');
  if ($raw === '' || $raw === false) return [];
  $data = json_decode($raw, true);
  return is_array($data) ? $data : [];
}

function method(): string {
  $m = strtoupper($_SERVER['REQUEST_METHOD']);
  if ($m === 'POST' && !empty($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'])) {
    return strtoupper($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE']);
  }
  return $m;
}

function send_json($data, int $code = 200): void {
  http_response_code($code);
  echo json_encode($data, JSON_UNESCAPED_SLASHES);
  exit;
}

function send_error(string $msg, int $code = 400): void {
  send_json(['error' => $msg], $code);
}

function require_int(?string $val, string $name): int {
  if ($val === null || $val === '' || !ctype_digit(ltrim($val, '-'))) {
    send_error("Invalid or missing {$name}", 400);
  }
  return (int)$val;
}

function get_department_for_part(string $part): string {
  $boxMaking = ['RSC', 'RSC w/ Print'];
  $boxAssy = [
    'Partition SL','Partition LS','Partition SS',
    'Partition Center','Partition Left','Partition Right',
    'Die-Cutted Pad','Die-Cutted Box','Die-Cutted Box w/ Print',
  ];
  $pallet = ['Pallet Base','Pallet Cover','Pallet Footings','Pallet Footings Cover'];
  if (in_array($part, $boxMaking, true)) return 'Box Making';
  if (in_array($part, $boxAssy, true))   return 'Box Assy';
  if (in_array($part, $pallet, true))    return 'Pallet Making';
  return 'Box Making';
}

function get_process_steps(string $department): array {
  if ($department === 'Box Making') {
    return ['Creaser', 'Print', 'Slot', 'Gluing/Stitching'];
  }
  if ($department === 'Box Assy') {
    return ['Creaser', 'Die-Cut', 'Scrap', 'Assy'];
  }
  if ($department === 'Pallet Making') {
    return ['Creaser', 'Laminating', 'Assy'];
  }
  return ['Process 1', 'Process 2', 'Process 3'];
}

function format_dt($val): ?string {
  if ($val === null || $val === '') return null;
  // MySQL gives 'YYYY-MM-DD HH:MM:SS' — convert to ISO
  $ts = strtotime($val);
  return $ts ? date('c', $ts) : (string)$val;
}

function map_customer_item(array $r): array {
  return [
    'id' => (int)$r['id'],
    'customerCode' => $r['customer_code'],
    'itemName' => $r['item_name'],
    'printColor' => $r['print_color'],
    'parts' => $r['parts'],
    'qtyPerSet' => (int)$r['qty_per_set'],
    'department' => $r['department'],
    'paperLength' => $r['paper_length'] !== null ? (float)$r['paper_length'] : null,
    'paperWidth' => $r['paper_width'] !== null ? (float)$r['paper_width'] : null,
    'paperCombination' => $r['paper_combination'],
    'createdAt' => format_dt($r['created_at']),
  ];
}

function map_order(array $r): array {
  return [
    'id' => (int)$r['id'],
    'customerCode' => $r['customer_code'],
    'itemName' => $r['item_name'],
    'category' => $r['category'],
    'orderQty' => (int)$r['order_qty'],
    'department' => $r['department'],
    'status' => $r['status'],
    'deadline' => format_dt($r['deadline']),
    'remarks' => $r['remarks'] ?? '',
    'paperLength' => $r['paper_length'] !== null ? (float)$r['paper_length'] : null,
    'paperWidth' => $r['paper_width'] !== null ? (float)$r['paper_width'] : null,
    'paperCombination' => $r['paper_combination'],
    'createdAt' => format_dt($r['created_at']),
    'completedAt' => format_dt($r['completed_at']),
  ];
}

function map_process_status(array $r): array {
  return [
    'id' => (int)$r['id'],
    'orderPartId' => (int)$r['order_part_id'],
    'orderId' => (int)$r['order_id'],
    'customerCode' => $r['customer_code'],
    'itemName' => $r['item_name'],
    'partName' => $r['part_name'],
    'department' => $r['department'],
    'qtyNeeded' => (int)$r['qty_needed'],
    'release' => (int)$r['release_qty'],
    'process1' => (int)$r['process1'],
    'process1Name' => $r['process1_name'],
    'process2' => (int)$r['process2'],
    'process2Name' => $r['process2_name'],
    'process3' => (int)$r['process3'],
    'process3Name' => $r['process3_name'],
    'process4' => $r['process4'] !== null ? (int)$r['process4'] : null,
    'process4Name' => $r['process4_name'],
    'remarks' => $r['remarks'] ?? '',
    'isFinished' => (bool)$r['is_finished'],
    'finishedAt' => format_dt($r['finished_at']),
    'createdAt' => format_dt($r['created_at']),
  ];
}
