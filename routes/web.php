<?php

use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\StorefrontController;
use App\Http\Controllers\TrackingController;
use Illuminate\Support\Facades\Route;

$checkoutThrottle = app()->environment('testing') ? 'throttle:5,1' : 'throttle:30,1';
$confirmThrottle = app()->environment('testing') ? 'throttle:5,1' : 'throttle:10,1';
$cancelThrottle = app()->environment('testing') ? 'throttle:5,1' : 'throttle:30,1';
$verifyThrottle = app()->environment('testing') ? 'throttle:5,1' : 'throttle:30,1';
$searchThrottle = app()->environment('testing') ? 'throttle:10,1' : 'throttle:30,1';
$reviewThrottle = app()->environment('testing') ? 'throttle:5,1' : 'throttle:15,1';

Route::get('/manifest.webmanifest', \App\Http\Controllers\PwaManifestController::class)->name('pwa.manifest');
Route::get('/manifest.json', \App\Http\Controllers\PwaManifestController::class);

Route::get('/', [StorefrontController::class, 'index'])->name('home');
Route::get('/p/{slug}', [ProductController::class, 'show'])->name('product.show');

Route::post('/checkout', [CheckoutController::class, 'store'])
    ->middleware($checkoutThrottle)
    ->name('checkout.store');

Route::get('/invoice/{invoiceCode}', [InvoiceController::class, 'show'])->name('invoice.show');
Route::post('/invoice/{invoiceCode}/confirm', [InvoiceController::class, 'confirm'])
    ->middleware($confirmThrottle)
    ->name('invoice.confirm');
Route::post('/invoice/{invoiceCode}/cancel', [InvoiceController::class, 'cancel'])
    ->middleware($cancelThrottle)
    ->name('invoice.cancel');
Route::post('/invoice/{invoiceCode}/verify', [InvoiceController::class, 'verify'])
    ->middleware($verifyThrottle)
    ->name('invoice.verify');
Route::post('/invoice/{invoiceCode}/review', [\App\Http\Controllers\ReviewController::class, 'store'])
    ->middleware($reviewThrottle)
    ->name('invoice.review');

Route::get('/cek-pesanan', [TrackingController::class, 'index'])->name('tracking.index');
Route::redirect('/track', '/cek-pesanan');
Route::redirect('/tracking', '/cek-pesanan');
Route::post('/cek-pesanan', [TrackingController::class, 'search'])
    ->middleware($searchThrottle)
    ->name('tracking.search');

Route::inertia('/syarat-ketentuan', 'static/Terms')->name('terms');
Route::inertia('/kebijakan-privasi', 'static/Privacy')->name('privacy');

// Telegram Webhook (Handled automatically by TelegramBotService, accepts POST updates and GET status)
Route::match(['get', 'post'], '/telegram/webhook', [\App\Http\Controllers\Telegram\TelegramWebhookController::class, 'handle'])->name('telegram.webhook');
Route::match(['get', 'post'], '/telegram/webhook/', [\App\Http\Controllers\Telegram\TelegramWebhookController::class, 'handle']);

// In-App Chatbot API (Zero-daemon, 24/7 in-browser customer support)
Route::post('/api/chat-bot/message', [\App\Http\Controllers\Api\InAppChatBotController::class, 'handle'])
    ->middleware('throttle:30,1')
    ->name('chatbot.message');

// WhatsApp Microservice Webhook (Self-Hosted Baileys Daemon)
Route::match(['get', 'post'], '/api/whatsapp/webhook', [\App\Http\Controllers\Api\WhatsAppWebhookController::class, 'handle'])
    ->name('whatsapp.webhook');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function (\Illuminate\Http\Request $request) {
        if ($request->user()?->is_admin) {
            return redirect()->route('admin.dashboard');
        }
        return \Inertia\Inertia::render('dashboard');
    })->name('dashboard');
});

Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [\App\Http\Controllers\Admin\AdminDashboardController::class, 'index'])->name('dashboard');
    Route::get('/verifying-count', function () {
        return response()->json([
            'count' => \App\Models\Order::where('status', \App\Enums\OrderStatus::VERIFYING)->count(),
        ]);
    })->name('verifying-count');

    // Orders Management
    Route::middleware('permission:orders.view')->group(function () {
        Route::get('/orders', [\App\Http\Controllers\Admin\AdminOrderController::class, 'index'])->name('orders.index');
        Route::get('/orders/{order}', [\App\Http\Controllers\Admin\AdminOrderController::class, 'show'])->name('orders.show');
        Route::get('/orders/{order}/proof', [\App\Http\Controllers\Admin\AdminOrderController::class, 'proof'])->name('orders.proof');
    });

    Route::middleware('permission:orders.process')->group(function () {
        Route::post('/orders/{order}/approve', [\App\Http\Controllers\Admin\AdminOrderController::class, 'approve'])->name('orders.approve');
        Route::post('/orders/{order}/fulfill', [\App\Http\Controllers\Admin\AdminOrderController::class, 'fulfill'])->name('orders.fulfill');
        Route::post('/orders/{order}/claim', [\App\Http\Controllers\Admin\AdminOrderController::class, 'claim'])->name('orders.claim');
        Route::post('/orders/{order}/release', [\App\Http\Controllers\Admin\AdminOrderController::class, 'release'])->name('orders.release');
        Route::post('/orders/{order}/reject', [\App\Http\Controllers\Admin\AdminOrderController::class, 'reject'])->name('orders.reject');
        Route::post('/orders/{order}/reactivate', [\App\Http\Controllers\Admin\AdminOrderController::class, 'reactivate'])->name('orders.reactivate');
        Route::post('/orders/{order}/revoke', [\App\Http\Controllers\Admin\AdminOrderController::class, 'revoke'])->name('orders.revoke');
    });

    Route::middleware('permission:orders.replace')->group(function () {
        Route::post('/orders/{order}/replace-account', [\App\Http\Controllers\Admin\AdminOrderController::class, 'replaceAccount'])->name('orders.replace-account');
    });

    // Products & Variants
    Route::middleware('permission:products.view')->group(function () {
        Route::get('/products', [\App\Http\Controllers\Admin\AdminProductController::class, 'index'])->name('products.index');
    });

    Route::middleware('permission:products.manage')->group(function () {
        Route::get('/products/create', [\App\Http\Controllers\Admin\AdminProductController::class, 'create'])->name('products.create');
        Route::post('/products', [\App\Http\Controllers\Admin\AdminProductController::class, 'store'])->name('products.store');
        Route::get('/products/{product}/edit', [\App\Http\Controllers\Admin\AdminProductController::class, 'edit'])->name('products.edit');
        Route::match(['put', 'patch'], '/products/{product}', [\App\Http\Controllers\Admin\AdminProductController::class, 'update'])->name('products.update');
        Route::delete('/products/{product}', [\App\Http\Controllers\Admin\AdminProductController::class, 'destroy'])->name('products.destroy');

        Route::post('/products/{product}/variants', [\App\Http\Controllers\Admin\AdminProductVariantController::class, 'store'])->name('products.variants.store');
        Route::put('/products/{product}/variants/{variant}', [\App\Http\Controllers\Admin\AdminProductVariantController::class, 'update'])->name('products.variants.update');
        Route::delete('/products/{product}/variants/{variant}', [\App\Http\Controllers\Admin\AdminProductVariantController::class, 'destroy'])->name('products.variants.destroy');
    });

    // Account Stocks
    Route::middleware('permission:accounts.view')->group(function () {
        Route::get('/accounts', [\App\Http\Controllers\Admin\AdminAccountController::class, 'index'])->name('accounts.index');
    });

    Route::middleware('permission:accounts.manage')->group(function () {
        Route::post('/accounts', [\App\Http\Controllers\Admin\AdminAccountController::class, 'store'])->name('accounts.store');
        Route::post('/accounts/bulk', [\App\Http\Controllers\Admin\AdminAccountController::class, 'bulkStore'])->name('accounts.bulk-store');
        Route::patch('/accounts/{account}/status', [\App\Http\Controllers\Admin\AdminAccountController::class, 'updateStatus'])->name('accounts.update-status');
        Route::delete('/accounts/{account}', [\App\Http\Controllers\Admin\AdminAccountController::class, 'destroy'])->name('accounts.destroy');
    });

    // Payment Methods
    Route::middleware('permission:payments.manage')->group(function () {
        Route::get('/payment-methods', [\App\Http\Controllers\Admin\AdminPaymentMethodController::class, 'index'])->name('payment-methods.index');
        Route::post('/payment-methods', [\App\Http\Controllers\Admin\AdminPaymentMethodController::class, 'store'])->name('payment-methods.store');
        Route::match(['put', 'patch', 'post'], '/payment-methods/{paymentMethod}', [\App\Http\Controllers\Admin\AdminPaymentMethodController::class, 'update'])->name('payment-methods.update');
        Route::delete('/payment-methods/{paymentMethod}', [\App\Http\Controllers\Admin\AdminPaymentMethodController::class, 'destroy'])->name('payment-methods.destroy');
    });

    // Banners
    Route::resource('banners', \App\Http\Controllers\Admin\AdminBannerController::class)
        ->middleware('permission:banners.manage');

    // Reviews Moderation
    Route::middleware('permission:reviews.manage')->group(function () {
        Route::get('/reviews', [\App\Http\Controllers\Admin\AdminReviewController::class, 'index'])->name('reviews.index');
        Route::patch('/reviews/{review}/visibility', [\App\Http\Controllers\Admin\AdminReviewController::class, 'toggleVisibility'])->name('reviews.visibility');
        Route::delete('/reviews/{review}', [\App\Http\Controllers\Admin\AdminReviewController::class, 'destroy'])->name('reviews.destroy');
    });

    // Bot Feedbacks & Ticket Monitoring
    Route::middleware('permission:feedbacks.manage')->group(function () {
        Route::get('/bot-feedbacks', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'index'])->name('bot-feedbacks.index');
        Route::post('/bot-feedbacks/cleanup', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'cleanup'])->name('bot-feedbacks.cleanup');
        Route::patch('/bot-feedbacks/{feedback}/status', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'updateStatus'])->name('bot-feedbacks.update-status');
        Route::post('/bot-feedbacks/{feedback}/reply-wa', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'replyWhatsApp'])->name('bot-feedbacks.reply-wa');
        Route::post('/bot-feedbacks/{feedback}/resume-bot', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'resumeWhatsAppBot'])->name('bot-feedbacks.resume-bot');
        Route::delete('/bot-feedbacks/{feedback}', [\App\Http\Controllers\Admin\AdminBotFeedbackController::class, 'destroy'])->name('bot-feedbacks.destroy');
    });

    // Store Settings & Integrations
    Route::middleware('permission:settings.manage')->group(function () {
        Route::get('/settings', [\App\Http\Controllers\Admin\AdminSettingController::class, 'index'])->name('settings.index');
        Route::post('/settings', [\App\Http\Controllers\Admin\AdminSettingController::class, 'update'])->name('settings.update');
        Route::post('/settings/overrides', [\App\Http\Controllers\Admin\AdminSettingController::class, 'storeOverride'])->name('settings.overrides.store');
        Route::delete('/settings/overrides/{override}', [\App\Http\Controllers\Admin\AdminSettingController::class, 'destroyOverride'])->name('settings.overrides.destroy');
        Route::post('/settings/test-telegram', [\App\Http\Controllers\Admin\AdminSettingController::class, 'testTelegram'])->name('settings.test-telegram');
        Route::post('/settings/detect-telegram-chat-id', [\App\Http\Controllers\Admin\AdminSettingController::class, 'detectTelegramChatId'])->name('settings.detect-telegram-chat-id');
        Route::post('/settings/setup-telegram-webhook', [\App\Http\Controllers\Admin\AdminSettingController::class, 'setupTelegramWebhook'])->name('settings.setup-telegram-webhook');
        Route::post('/settings/remove-telegram-webhook', [\App\Http\Controllers\Admin\AdminSettingController::class, 'removeTelegramWebhook'])->name('settings.remove-telegram-webhook');
        Route::post('/settings/simulate-telegram-webhook', [\App\Http\Controllers\Admin\AdminSettingController::class, 'simulateTelegramWebhook'])->name('settings.simulate-telegram-webhook');

        // WhatsApp Self-Hosted Bot Admin Actions
        Route::get('/settings/whatsapp/status', [\App\Http\Controllers\Admin\AdminSettingController::class, 'whatsappStatus'])->name('settings.whatsapp.status');
        Route::get('/settings/whatsapp/qr', [\App\Http\Controllers\Admin\AdminSettingController::class, 'whatsappQr'])->name('settings.whatsapp.qr');
        Route::post('/settings/whatsapp/logout', [\App\Http\Controllers\Admin\AdminSettingController::class, 'whatsappLogout'])->name('settings.whatsapp.logout');
        Route::post('/settings/whatsapp/test', [\App\Http\Controllers\Admin\AdminSettingController::class, 'whatsappTest'])->name('settings.whatsapp.test');
    });

    // Team & RBAC Management (Owner or users with users.manage permission)
    Route::middleware('permission:users.manage')->group(function () {
        Route::get('/users', [\App\Http\Controllers\Admin\AdminUserController::class, 'index'])->name('users.index');
        Route::post('/users', [\App\Http\Controllers\Admin\AdminUserController::class, 'store'])->name('users.store');
        Route::put('/users/{user}', [\App\Http\Controllers\Admin\AdminUserController::class, 'update'])->name('users.update');
        Route::patch('/users/{user}/status', [\App\Http\Controllers\Admin\AdminUserController::class, 'toggleStatus'])->name('users.toggle-status');
        Route::delete('/users/{user}', [\App\Http\Controllers\Admin\AdminUserController::class, 'destroy'])->name('users.destroy');
    });
});

require __DIR__.'/settings.php';

