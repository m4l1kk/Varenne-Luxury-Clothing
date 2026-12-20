<?php
// Backend entry point (FlightPHP). Every request to backend/ is sent here by .htaccess.
// Flow: middleware/ (token, request log) -> routes/ (read the request, check the role)
//       -> services/ (validation, business rules) -> dao/ (SQL).

require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/config/config.php';
require_once __DIR__ . '/utils/Logger.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/middleware/RequestLogger.php';

foreach (glob(__DIR__ . '/services/*.php') as $file) {
    require_once $file;
}

// One shared instance of each service, used in the routes as Flight::productService() etc.
Flight::register('userService', 'UserService');
Flight::register('addressService', 'AddressService');
Flight::register('categoryService', 'CategoryService');
Flight::register('productService', 'ProductService');
Flight::register('variantService', 'ProductVariantService');
Flight::register('cartService', 'CartItemService');
Flight::register('wishlistService', 'WishlistItemService');
Flight::register('orderService', 'OrderService');
Flight::register('orderItemService', 'OrderItemService');
Flight::register('reviewService', 'ReviewService');
Flight::register('currencyService', 'CurrencyService');
Flight::register('authService', 'AuthService');

// Middleware (Milestone 4). Flight::auth() holds the signed-in user of this request (see AuthMiddleware.php);
// routes call Flight::auth()->requireLogin(), ->requireRole(Roles::ADMIN) or ->requireSelfOrAdmin($id).
Flight::register('auth', 'AuthMiddleware');

// Before every route: start the request timer and read the JWT, if one was sent (401 if it is invalid).
Flight::before('start', function () {
    RequestLogger::start();
    Flight::auth()->readToken();
});

// After every route that finished normally: one line in logs/info.log (method, path, status, time, user).
Flight::after('start', function () {
    RequestLogger::finish(Flight::response()->status());
});

foreach (glob(__DIR__ . '/routes/*Routes.php') as $file) {
    require_once $file;
}

// Error handling: every error becomes a JSON message. Expected errors (ApiException) keep their
// status code; anything else is written to logs/error.log and the client only gets a generic
// message, never a stack trace, SQL query or file path.
// jsonHalt() is used here instead of json(): in FlightPHP 3 a response written inside the error
// handler is not sent automatically, so json() alone produced an empty "200 OK".
Flight::map('error', function (Throwable $e) {
    Flight::response()->clearBody();

    if ($e instanceof ApiException) {
        // Expected answers go to info.log like any other request; 401 and 403 also go to error.log.
        RequestLogger::finish($e->getStatus(), $e->getMessage());
        Flight::jsonHalt(['error' => $e->getMessage()], $e->getStatus());
    }
    if ($e instanceof PDOException && $e->getCode() === '23000') {
        // Duplicate value or a row that other rows still depend on.
        RequestLogger::finish(409);
        Logger::error(sprintf('409 %s %s: %s (%s:%d)', RequestLogger::who(), get_class($e), $e->getMessage(), basename($e->getFile()), $e->getLine()));
        Flight::jsonHalt(['error' => 'This change conflicts with existing data (duplicate value or linked records)'], 409);
    }

    RequestLogger::finish(500);
    Logger::error(sprintf('500 %s %s: %s (%s:%d)', RequestLogger::who(), get_class($e), $e->getMessage(), basename($e->getFile()), $e->getLine()));

    Flight::jsonHalt(['error' => 'Something went wrong on the server. Please try again later.'], 500);
});

Flight::map('notFound', function () {
    RequestLogger::finish(404);
    Flight::jsonHalt(['error' => 'Route not found'], 404);
});

/**
 * @OA\Get(
 *     path="/", tags={"status"}, summary="Check that the API is running", security={},
 *     @OA\Response(response=200, description="API status")
 * )
 */
Flight::route('GET /', function () {
    Flight::json(['status' => 'ok', 'message' => 'Varenne API', 'docs' => 'public/v1/docs/']);
});

Flight::start();
