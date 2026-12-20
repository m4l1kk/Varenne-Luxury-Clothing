<?php
// Copy this file to config.php and fill in your local values.
// config.php is listed in .gitignore so secrets never reach GitHub.

define('DB_HOST', 'localhost');
define('DB_PORT', 3306);
define('DB_NAME', 'varenne');
define('DB_USER', 'root');
define('DB_PASSWORD', '');

// Secret that signs the login tokens (JWT, HS256). Use a long random value of at least 32 characters, e.g. the
// output of: php -r "echo bin2hex(random_bytes(32));"  Tokens signed with another secret are refused (401).
define('JWT_SECRET', 'replace-with-a-random-string-of-at-least-32-characters');
define('EXCHANGE_API_URL', 'https://api.frankfurter.dev/v1'); // external API: Frankfurter exchange rates (no key needed)
