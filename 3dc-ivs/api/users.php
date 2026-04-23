<?php
require_once __DIR__ . '/_bootstrap.php';
require_superadmin();

$method = method();
$id = isset($_GET['id']) ? require_int($_GET['id'], 'id') : null;

// Make sure the password_plain column exists (added in a later release).
try {
  db()->exec("ALTER TABLE users ADD COLUMN password_plain VARCHAR(255) NULL");
} catch (PDOException $e) { /* already exists — ignore */ }

try {
  if ($method === 'GET') {
    $stmt = db()->query('SELECT id, username, password_plain, role, created_at FROM users ORDER BY created_at ASC');
    send_json($stmt->fetchAll());
  }

  if ($method === 'POST') {
    $b = json_input();
    $username = trim($b['username'] ?? '');
    $password = (string)($b['password'] ?? '');
    $role     = ($b['role'] ?? 'user') === 'superadmin' ? 'superadmin' : 'user';
    if ($username === '' || strlen($username) > 64) send_error('Username is required (max 64 chars)', 400);
    if (strlen($password) < 4) send_error('Password must be at least 4 characters', 400);

    $check = db()->prepare('SELECT 1 FROM users WHERE username = ? LIMIT 1');
    $check->execute([$username]);
    if ($check->fetch()) send_error('Username already exists', 409);

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $ins = db()->prepare('INSERT INTO users (username, password_hash, password_plain, role) VALUES (?, ?, ?, ?)');
    $ins->execute([$username, $hash, $password, $role]);
    $newId = (int)db()->lastInsertId();
    send_json(['id' => $newId, 'username' => $username, 'role' => $role], 201);
  }

  if ($method === 'PATCH' && $id !== null) {
    $b = json_input();
    $sets = [];
    $params = [];
    if (!empty($b['password'])) {
      if (strlen($b['password']) < 4) send_error('Password must be at least 4 characters', 400);
      $sets[] = 'password_hash = ?';
      $params[] = password_hash((string)$b['password'], PASSWORD_BCRYPT);
      $sets[] = 'password_plain = ?';
      $params[] = (string)$b['password'];
    }
    if (isset($b['role'])) {
      $role = $b['role'] === 'superadmin' ? 'superadmin' : 'user';
      if ($id === (int)$_SESSION['user_id'] && $role !== 'superadmin') {
        $cnt = (int)db()->query("SELECT COUNT(*) FROM users WHERE role='superadmin'")->fetchColumn();
        if ($cnt <= 1) send_error('Cannot demote the last superadmin', 400);
      }
      $sets[] = 'role = ?';
      $params[] = $role;
    }
    if (!$sets) send_error('Nothing to update', 400);
    $params[] = $id;
    $sql = 'UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ?';
    $u = db()->prepare($sql);
    $u->execute($params);
    send_json(['ok' => true]);
  }

  if ($method === 'DELETE' && $id !== null) {
    if ($id === (int)$_SESSION['user_id']) send_error('You cannot delete your own account', 400);
    $stmt = db()->prepare('SELECT role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) send_error('User not found', 404);
    if ($row['role'] === 'superadmin') {
      $cnt = (int)db()->query("SELECT COUNT(*) FROM users WHERE role='superadmin'")->fetchColumn();
      if ($cnt <= 1) send_error('Cannot delete the last superadmin', 400);
    }
    $d = db()->prepare('DELETE FROM users WHERE id = ?');
    $d->execute([$id]);
    send_json(['ok' => true]);
  }

  send_error('Method not allowed', 405);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
