<?php
// Sign up and sign in (Milestone 4). The password is checked with password_verify() against the hash in
// the database; on success the client gets a JWT and the user (never the password hash).

require_once __DIR__ . '/ApiException.php';
require_once __DIR__ . '/UserService.php';
require_once __DIR__ . '/../dao/UserDao.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../utils/Logger.php';

class AuthService
{
    private UserDao $userDao;
    private UserService $userService;

    public function __construct()
    {
        $this->userDao = new UserDao();
        $this->userService = new UserService();
    }

    // POST /auth/register: everyone who signs up is a customer; only an admin can create admins (POST /users).
    public function register(array $data): array
    {
        $data['role'] = Roles::CUSTOMER;
        $user = $this->userService->add($data);
        Logger::info("New customer registered: user {$user['id']}");
        return ['token' => AuthMiddleware::createToken($user), 'user' => $user];
    }

    // POST /auth/login
    public function login(array $data): array
    {
        $email = is_string($data['email'] ?? null) ? strtolower(trim($data['email'])) : '';
        $password = is_string($data['password'] ?? null) ? $data['password'] : '';
        if ($email === '' || $password === '') {
            throw new ApiException('Email and password are required');
        }

        $user = $this->userDao->getByEmail($email);
        // The same message for an unknown email and a wrong password, so the API does not reveal which emails exist.
        if ($user === null || !password_verify($password, $user['password_hash'])) {
            // RequestLogger writes this 401 to logs/error.log.
            throw new ApiException('Wrong email or password', 401);
        }

        Logger::info("Login successful: user={$user['id']} role={$user['role']}");
        unset($user['password_hash']);
        return ['token' => AuthMiddleware::createToken($user), 'user' => $user];
    }

    // GET /auth/me: the signed-in user, read fresh from the database.
    public function me(int $userId): array
    {
        return $this->userService->getById($userId);
    }
}
