<?php
// General information for the OpenAPI document. The endpoints themselves are described by
// the @OA comments above each route in backend/routes/.

/**
 * @OA\OpenApi(
 *     security={{"bearerAuth": {}}}
 * )
 * @OA\Info(
 *     title="Varenne API",
 *     version="1.0",
 *     description="REST API of the Varenne luxury clothing shop (Web Programming project, Milestone 4).
 *     Sign in with POST /auth/login, copy the token, click Authorize and paste it. Public routes (the catalogue,
 *     sign in/up) also work without a token; the rest answer 401 without one and 403 for the wrong role.
 *     Test accounts: admin@varenne.com / Admin123! and amina@example.com / Customer123!"
 * )
 * @OA\Server(
 *     url="http://localhost/MalikIslamovic/Foundations-of-Frontend/backend",
 *     description="Local XAMPP"
 * )
 * @OA\SecurityScheme(
 *     securityScheme="bearerAuth",
 *     type="http",
 *     scheme="bearer",
 *     bearerFormat="JWT"
 * )
 */
