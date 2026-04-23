<?php
// One-time installer:
//   1. Creates the `inventory_db` database (if missing)
//   2. Runs db.sql to create all tables (if missing)
//   3. Creates the first administrator account
// DELETE THIS FILE after running it once.

require_once __DIR__ . '/config.php';

header('Content-Type: text/html; charset=utf-8');

function run_sql_file(PDO $pdo, string $path): void {
  $sql = file_get_contents($path);
  if ($sql === false) throw new RuntimeException("Cannot read $path");
  // Strip the CREATE DATABASE / USE lines — we already selected the DB.
  $sql = preg_replace('/^\s*CREATE\s+DATABASE.*?;/ims', '', $sql);
  $sql = preg_replace('/^\s*USE\s+\w+\s*;/im', '', $sql);
  // Split on semicolons that end a statement (simple split — our schema has no
  // procedures or DELIMITER blocks).
  $statements = array_filter(array_map('trim', explode(';', $sql)));
  foreach ($statements as $stmt) {
    if ($stmt === '') continue;
    $pdo->exec($stmt);
  }
}

try {
  // --- Step 1: connect to the server (no DB) and create the database ---
  $serverPdo = new PDO(
    'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';charset=utf8mb4',
    DB_USER, DB_PASS,
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
  );
  $dbName = DB_NAME;
  $serverPdo->exec("CREATE DATABASE IF NOT EXISTS `$dbName` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

  // --- Step 2: connect to that database and create tables ---
  $pdo = new PDO(
    'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ';dbname=' . DB_NAME . ';charset=utf8mb4',
    DB_USER, DB_PASS,
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
  );

  $sqlFile = __DIR__ . '/db.sql';
  if (file_exists($sqlFile)) {
    run_sql_file($pdo, $sqlFile);
  } else {
    // Fallback: at least create the users table if db.sql is missing.
    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      username      VARCHAR(64)  NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  }

  // --- Step 3: account creation ---
  $count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();

  if ($count > 0) {
    echo "<h2>✓ Setup complete</h2>";
    echo "<p>The database <code>" . htmlspecialchars(DB_NAME) . "</code> and all tables are ready.</p>";
    echo "<p>The default superadmin account has already been created:</p>";
    echo "<ul><li>Username: <strong>admin</strong></li><li>Password: <strong>42n36nc2pbkW</strong></li></ul>";
    echo "<p>You can manage additional accounts from the <strong>Users</strong> page in the sidebar after signing in.</p>";
    echo "<p><strong>Please delete <code>install.php</code> from the server now.</strong></p>";
    echo '<p><a href="login.html">Go to sign in →</a></p>';
    exit;
  }

  $username = $_POST['username'] ?? '';
  $password = $_POST['password'] ?? '';

  if ($_SERVER['REQUEST_METHOD'] !== 'POST' || $username === '' || $password === '') {
    ?>
    <!DOCTYPE html>
    <html><head><title>First-time setup</title>
    <style>
      body{font-family:system-ui,sans-serif;max-width:480px;margin:60px auto;padding:24px;background:#f7f8fa;color:#111}
      h1{margin-top:0}
      input{display:block;width:100%;padding:10px;margin:6px 0 14px;border:1px solid #d1d5db;border-radius:6px;font-size:14px;box-sizing:border-box}
      label{font-weight:600;font-size:13px}
      button{background:#2563eb;color:#fff;border:0;padding:10px 18px;border-radius:6px;font-size:14px;cursor:pointer}
      .card{background:#fff;padding:24px;border-radius:10px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
      .note{font-size:12px;color:#6b7280;margin-top:16px}
      .ok{background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;padding:10px 12px;border-radius:6px;font-size:13px;margin-bottom:16px}
    </style></head>
    <body>
      <div class="card">
        <div class="ok">✓ Database <code><?= htmlspecialchars(DB_NAME) ?></code> and tables are ready.</div>
        <h1>Create administrator account</h1>
        <p>This is a one-time setup. Choose a username and password for the first account.</p>
        <form method="POST">
          <label>Username</label>
          <input name="username" value="admin" required />
          <label>Password</label>
          <input name="password" type="password" required minlength="4" />
          <button type="submit">Create account</button>
        </form>
        <p class="note">After creation, <strong>delete <code>install.php</code></strong> from the server.</p>
      </div>
    </body></html>
    <?php
    exit;
  }

  $hash = password_hash($password, PASSWORD_BCRYPT);
  $stmt = $pdo->prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
  $stmt->execute([$username, $hash]);

  echo "<h2>✓ Setup complete</h2>";
  echo "<p>Database created, tables created, account created.</p>";
  echo "<p>Username: <strong>" . htmlspecialchars($username) . "</strong></p>";
  echo "<p><strong>IMPORTANT:</strong> Delete <code>install.php</code> from the server now.</p>";
  echo '<p><a href="login.html">Go to sign in →</a></p>';
} catch (Throwable $e) {
  echo "<h2>Installation failed</h2><pre>" . htmlspecialchars($e->getMessage()) . "</pre>";
  echo "<p>Make sure MySQL is running in XAMPP and the credentials in <code>config.php</code> are correct.</p>";
}
