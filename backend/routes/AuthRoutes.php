<?php
// Sign up / sign in. These are the only routes that hand out tokens; every protected route then expects
// the header  Authorization: Bearer <token>  (use the "Authorize" button in Swagger).

/**
 * @OA\Post(
 *     path="/auth/register", tags={"auth"}, security={}, summary="Create a customer account and sign in",
 *     @OA\RequestBody(required=true, @OA\JsonContent(
 *         required={"first_name", "last_name", "email", "password"},
 *         @OA\Property(property="first_name", type="string", example="Lejla"),
 *         @OA\Property(property="last_name", type="string", example="Begic"),
 *         @OA\Property(property="email", type="string", example="lejla@example.com"),
 *         @OA\Property(property="password", type="string", example="Customer123!"),
 *         @OA\Property(property="phone", type="string", example="+387 61 555 666")
 *     )),
 *     @OA\Response(response=201, description="The token and the new user (role customer)"),
 *     @OA\Response(response=400, description="Missing or invalid field"),
 *     @OA\Response(response=409, description="Email already used")
 * )
 */
Flight::route('POST /auth/register', function () {
    Flight::json(Flight::authService()->register(Flight::request()->data->getData()), 201);
});

/**
 * @OA\Post(
 *     path="/auth/login", tags={"auth"}, security={}, summary="Sign in and get a JWT (valid for 24 hours)",
 *     @OA\RequestBody(required=true, @OA\JsonContent(
 *         required={"email", "password"},
 *         @OA\Property(property="email", type="string", example="admin@varenne.com"),
 *         @OA\Property(property="password", type="string", example="Admin123!")
 *     )),
 *     @OA\Response(response=200, description="The token and the user"),
 *     @OA\Response(response=400, description="Email or password missing"),
 *     @OA\Response(response=401, description="Wrong email or password")
 * )
 */
Flight::route('POST /auth/login', function () {
    Flight::json(Flight::authService()->login(Flight::request()->data->getData()));
});

/**
 * @OA\Get(
 *     path="/auth/me", tags={"auth"}, summary="The signed-in user",
 *     @OA\Response(response=200, description="The user from the token"),
 *     @OA\Response(response=401, description="Missing, invalid or expired token")
 * )
 */
Flight::route('GET /auth/me', function () {
    $user = Flight::auth()->requireLogin();
    Flight::json(Flight::authService()->me((int) $user['id']));
});
