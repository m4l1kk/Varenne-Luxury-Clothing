<?php
// Authentication and authorization (Milestone 4).
// 1. readToken() runs before every request (Flight::before('start') in index.php). If the request has an
//    "Authorization: Bearer <token>" header, the JWT is checked and the user inside it is kept for this
//    request. A token that is broken, forged or expired is refused with 401 right away.
// 2. Protected routes then call one of the checks below. They throw ApiException, so the error handler
//    in index.php answers 401 (not signed in) or 403 (signed in, but not allowed).

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

require_once __DIR__ . '/../services/ApiException.php';

class Roles
{
    public const ADMIN = 'admin';
    public const CUSTOMER = 'customer';
}

class AuthMiddleware
{
    private const TOKEN_LIFETIME = 86400; // a token is valid for 24 hours

    // The user from the token: ['id' => 2, 'email' => ..., 'role' => 'customer', ...], or null for a guest.
    private ?array $user = null;

    public function readToken(): void
    {
        $header = Flight::request()->getHeader('Authorization')
            ?: ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if ($header === '') {
            return; // guest: public routes still work, protected ones answer 401
        }
        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $match)) {
            throw new ApiException('The Authorization header must look like "Bearer <token>"', 401);
        }
        try {
            $payload = JWT::decode($match[1], new Key(JWT_SECRET, 'HS256'));
        } catch (Firebase\JWT\ExpiredException $e) {
            throw new ApiException('Your session has expired. Please sign in again.', 401);
        } catch (Throwable $e) {
            throw new ApiException('Invalid token. Please sign in again.', 401);
        }
        $this->user = (array) $payload->user;
    }

    public function user(): ?array
    {
        return $this->user;
    }

    public function isAdmin(): bool
    {
        return $this->user !== null && $this->user['role'] === Roles::ADMIN;
    }

    // Any signed-in user (customer or admin).
    public function requireLogin(): array
    {
        if ($this->user === null) {
            throw new ApiException('Please sign in first (missing token)', 401);
        }
        return $this->user;
    }

    public function requireRole(string $role): void
    {
        $this->requireLogin();
        if ($this->user['role'] !== $role) {
            throw new ApiException('You do not have permission to do this', 403);
        }
    }

    // A customer may only reach their own data (their bag, orders, addresses, ...); an admin may reach everyone's.
    public function requireSelfOrAdmin($ownerId): void
    {
        $this->requireLogin();
        if (!$this->isAdmin() && (int) $ownerId !== (int) $this->user['id']) {
            throw new ApiException('You can only access your own data', 403);
        }
    }

    // For request bodies with a user_id (bag, wishlist, checkout, reviews, addresses):
    // a customer always acts as themself, so user_id is filled in from the token; sending someone
    // else's id is refused. An admin may send any user_id (default: their own).
    public function withUserId(array $data): array
    {
        $this->requireLogin();
        if (!isset($data['user_id']) || $data['user_id'] === '') {
            $data['user_id'] = $this->user['id'];
        }
        $this->requireSelfOrAdmin($data['user_id']);
        return $data;
    }

    // Fields only an admin may send (e.g. a customer cannot make themself an admin).
    public function requireAdminFor(array $data, array $fields): void
    {
        if ($this->isAdmin()) {
            return;
        }
        foreach ($fields as $field) {
            if (array_key_exists($field, $data)) {
                throw new ApiException("Only an admin can change '$field'", 403);
            }
        }
    }

    // Creates the token sent to the browser after login. It is signed with JWT_SECRET (config.php),
    // so the client cannot change the role inside it without the signature failing.
    public static function createToken(array $user): string
    {
        $now = time();
        $payload = [
            'iat'  => $now,
            'exp'  => $now + self::TOKEN_LIFETIME,
            'user' => [
                'id'         => (int) $user['id'],
                'email'      => $user['email'],
                'first_name' => $user['first_name'],
                'role'       => $user['role'],
            ],
        ];
        return JWT::encode($payload, JWT_SECRET, 'HS256');
    }
}
