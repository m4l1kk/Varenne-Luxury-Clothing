<?php
// Request logging (Milestone 4): one line per API request in logs/info.log, e.g.
//   [2026-12-19 10:15:02] INFO GET /orders 200 user=1 role=admin 12ms ip=127.0.0.1
// Rejected requests (401/403, also a failed login) get a second line in logs/error.log with the reason.
// start() runs before the route, finish() after it (and from the error handler for 4xx answers).
// Request bodies are never logged, so passwords and tokens never reach the log file.

require_once __DIR__ . '/../utils/Logger.php';

class RequestLogger
{
    private static float $started = 0;
    private static bool $logged = false;

    public static function start(): void
    {
        self::$started = microtime(true);
    }

    public static function finish(int $status, string $reason = ''): void
    {
        if (self::$logged || !isset($_SERVER['REQUEST_METHOD'])) {
            return;
        }
        self::$logged = true;

        $ms = self::$started > 0 ? (int) round((microtime(true) - self::$started) * 1000) : 0;
        Logger::info(sprintf('%d %s %dms ip=%s', $status, self::who(), $ms, Flight::request()->ip));
        if ($status === 401 || $status === 403) {
            Logger::error(sprintf('%d %s Rejected: %s ip=%s', $status, self::who(), $reason, Flight::request()->ip));
        }
    }

    // "user=2 role=customer", or "user=guest role=none" without a valid token.
    public static function who(): string
    {
        $user = Flight::auth()->user();
        return $user ? "user={$user['id']} role={$user['role']}" : 'user=guest role=none';
    }
}
