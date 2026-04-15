<?php
// CORS global helper
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
    header('Access-Control-Allow-Credentials: true');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'jobsearch');

function getDB(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            "mysql:host=".DB_HOST.";dbname=".DB_NAME.";charset=utf8mb4",
            DB_USER, DB_PASS,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
             PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
    }
    return $pdo;
}

if (session_status() === PHP_SESSION_NONE) session_start();

function isLoggedIn(): bool { return isset($_SESSION['user_id']); }
function currentUser(): ?array { return $_SESSION['user'] ?? null; }

function requireLogin(): void {
    if (!isLoggedIn()) { header('Location: index.php'); exit; }
}
function requireRole(string $role): void {
    requireLogin();
    if (($_SESSION['user']['role'] ?? '') !== $role) {
        jsonResponse(['error' => 'Accès refusé'], 403);
    }
}
function jsonResponse(mixed $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function sanitize(string $s): string {
    return htmlspecialchars(strip_tags(trim($s)), ENT_QUOTES, 'UTF-8');
}
function createNotif(int $uid, string $type, string $msg, string $lien = ''): void {
    $db = getDB();
    $db->prepare("INSERT INTO notifications (utilisateur_id,type,message,lien) VALUES(?,?,?,?)")
       ->execute([$uid, $type, $msg, $lien]);
}