<?php
require_once __DIR__ . '/_bootstrap.php';

$action = $_GET['action'] ?? '';
$method = method();

try {
  if ($action === 'login' && $method === 'POST') {
    $b = json_input();
    $username = trim($b['username'] ?? '');
    $password = (string)($b['password'] ?? '');
    if ($username === '' || $password === '') {
      send_error('Username and password are required', 400);
    }
    $stmt = db()->prepare('SELECT id, username, password_hash, role FROM users WHERE username = ? LIMIT 1');
    $stmt->execute([$username]);
    $user = $stmt->fetch();
    if (!$user || !password_verify($password, $user['password_hash'])) {
      send_error('Invalid username or password', 401);
    }
    session_regenerate_id(true);
    $_SESSION['user_id']  = (int)$user['id'];
    $_SESSION['username'] = $user['username'];
    $_SESSION['role']     = $user['role'] ?: 'user';
    send_json([
      'id'       => (int)$user['id'],
      'username' => $user['username'],
      'role'     => $_SESSION['role'],
    ]);
  }

  if ($action === 'logout' && $method === 'POST') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
      $p = session_get_cookie_params();
      setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
    send_json(['ok' => true]);
  }

  if ($action === 'me' && $method === 'GET') {
    if (empty($_SESSION['user_id'])) send_error('Not authenticated', 401);
    send_json([
      'id'       => (int)$_SESSION['user_id'],
      'username' => $_SESSION['username'] ?? '',
      'role'     => $_SESSION['role']     ?? 'user',
    ]);
  }

  if ($action === 'change-password' && $method === 'POST') {
    require_auth();
    $b = json_input();
    $current = (string)($b['currentPassword'] ?? '');
    $new     = (string)($b['newPassword']     ?? '');
    if ($new === '' || strlen($new) < 4) send_error('New password must be at least 4 characters', 400);
    $stmt = db()->prepare('SELECT password_hash FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([(int)$_SESSION['user_id']]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($current, $row['password_hash'])) {
      send_error('Current password is incorrect', 401);
    }
    $hash = password_hash($new, PASSWORD_BCRYPT);
    // Try to also store plaintext (column exists in newer installs); ignore if missing.
    try {
      $u = db()->prepare('UPDATE users SET password_hash = ?, password_plain = ? WHERE id = ?');
      $u->execute([$hash, $new, (int)$_SESSION['user_id']]);
    } catch (PDOException $ex) {
      $u = db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
      $u->execute([$hash, (int)$_SESSION['user_id']]);
    }
    send_json(['ok' => true]);
  }

  send_error('Unknown action', 404);
} catch (PDOException $e) {
  send_error('Database error: ' . $e->getMessage(), 500);
}
