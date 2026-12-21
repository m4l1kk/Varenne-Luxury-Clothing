<?php

/**
 * @OA\Get(
 *     path="/users/{id}/cart", tags={"cart"}, summary="The user's bag with line totals and the bag total",
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer", example=2)),
 *     @OA\Response(response=200, description="Object with items and total"),
 *     @OA\Response(response=400, description="User does not exist"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('GET /users/@id:[0-9]+/cart', function ($id) {
    Flight::auth()->requireSelfOrAdmin($id);
    Flight::json(Flight::cartService()->getByUserId((int) $id));
});

/**
 * @OA\Delete(
 *     path="/users/{id}/cart", tags={"cart"}, summary="Empty the user's bag",
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer", example=2)),
 *     @OA\Response(response=200, description="Number of removed lines"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('DELETE /users/@id:[0-9]+/cart', function ($id) {
    Flight::auth()->requireSelfOrAdmin($id);
    Flight::json(['removed' => Flight::cartService()->clear((int) $id)]);
});

/**
 * @OA\Get(
 *     path="/cart-items/{id}", tags={"cart"}, summary="Get one bag line",
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer", example=1)),
 *     @OA\Response(response=200, description="The bag line"),
 *     @OA\Response(response=404, description="Cart item not found"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('GET /cart-items/@id:[0-9]+', function ($id) {
    $row = Flight::cartService()->getById((int) $id);
    Flight::auth()->requireSelfOrAdmin($row['user_id']);
    Flight::json($row);
});

/**
 * @OA\Post(
 *     path="/cart-items", tags={"cart"}, summary="Add to bag (adding the same variant again raises its quantity)",
 *     @OA\RequestBody(required=true, @OA\JsonContent(
 *         required={"user_id", "variant_id"},
 *         @OA\Property(property="user_id", type="integer", example=2),
 *         @OA\Property(property="variant_id", type="integer", example=9),
 *         @OA\Property(property="quantity", type="integer", example=1)
 *     )),
 *     @OA\Response(response=201, description="The bag line"),
 *     @OA\Response(response=400, description="Missing or invalid field"),
 *     @OA\Response(response=409, description="Not enough stock"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('POST /cart-items', function () {
    $data = Flight::auth()->withUserId(Flight::request()->data->getData());
    Flight::json(Flight::cartService()->add($data), 201);
});

/**
 * @OA\Put(
 *     path="/cart-items/{id}", tags={"cart"}, summary="Change the quantity of a bag line",
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer", example=1)),
 *     @OA\RequestBody(required=true, @OA\JsonContent(
 *         required={"quantity"},
 *         @OA\Property(property="quantity", type="integer", example=2)
 *     )),
 *     @OA\Response(response=200, description="The updated bag line"),
 *     @OA\Response(response=404, description="Cart item not found"),
 *     @OA\Response(response=409, description="Not enough stock"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('PUT /cart-items/@id:[0-9]+', function ($id) {
    Flight::auth()->requireSelfOrAdmin(Flight::cartService()->getById((int) $id)['user_id']);
    Flight::json(Flight::cartService()->update((int) $id, Flight::request()->data->getData()));
});

/**
 * @OA\Delete(
 *     path="/cart-items/{id}", tags={"cart"}, summary="Remove a line from the bag",
 *     @OA\Parameter(name="id", in="path", required=true, @OA\Schema(type="integer")),
 *     @OA\Response(response=200, description="Deleted"),
 *     @OA\Response(response=404, description="Cart item not found"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('DELETE /cart-items/@id:[0-9]+', function ($id) {
    Flight::auth()->requireSelfOrAdmin(Flight::cartService()->getById((int) $id)['user_id']);
    Flight::cartService()->delete((int) $id);
    Flight::json(['message' => "Cart item $id deleted"]);
});

/**
 * @OA\Get(
 *     path="/cart-items", tags={"cart"}, summary="List every bag line (all users)",
 *     @OA\Response(response=200, description="Array of cart items"),
 *     @OA\Response(response=401, description="Not signed in (missing or invalid token)"),
 *     @OA\Response(response=403, description="Signed in, but not allowed (wrong role or someone else's data)")
 * )
 */
Flight::route('GET /cart-items', function () {
    Flight::auth()->requireRole(Roles::ADMIN);
    Flight::json(Flight::cartService()->getAll());
});
