<?php

namespace App\Actions\Order;

use App\Enums\AccountStatus;
use App\Enums\DeliveryType;
use App\Enums\FulfillmentStatus;
use App\Enums\OrderStatus;
use App\Enums\OrderType;
use App\Exceptions\InvalidStatusTransitionException;
use App\Models\Order;
use App\Models\ProductAccount;
use DomainException;
use Illuminate\Support\Facades\DB;

class ApproveOrder
{
    /**
     * Approve order: transitions VERIFYING -> PAID.
     * Sets paid_at, access_starts_at, access_expires_at based on variant duration_hours.
     * Updates account: BUY -> SOLD, RENT -> RENTED + rented_until.
     * Optionally swaps assigned unit if new account is provided.
     */
    public function handle(
        Order $order, 
        ?int $newAccountId = null, 
        string $actor = 'admin:1',
        ?string $deliveryLink = null,
        ?string $deliveryMessage = null,
        ?string $fulfillmentStatusInput = null
    ): Order
    {
        return DB::transaction(function () use ($order, $newAccountId, $actor, $deliveryLink, $deliveryMessage, $fulfillmentStatusInput) {
            $order = Order::where('id', $order->id)->lockForUpdate()->firstOrFail();

            if (! $order->status->canTransitionTo(OrderStatus::PAID)) {
                throw new InvalidStatusTransitionException($order->status->value, OrderStatus::PAID->value);
            }

            $variant = $order->variant;
            if (! $variant) {
                throw new DomainException('Varian produk untuk pesanan ini tidak ditemukan.');
            }

            // Swap account unit if requested
            if ($newAccountId && (int) $newAccountId !== (int) $order->account_id) {
                $newAccount = ProductAccount::where('id', $newAccountId)
                    ->where('product_id', $order->product_id)
                    ->where('kind', $order->order_type->value)
                    ->where('status', AccountStatus::AVAILABLE)
                    ->lockForUpdate()
                    ->first();

                if (! $newAccount) {
                    throw new DomainException('Unit akun pengganti tidak tersedia atau tidak sesuai dengan layanan ini.');
                }

                // Release old account
                if ($order->account_id) {
                    ProductAccount::where('id', $order->account_id)
                        ->lockForUpdate()
                        ->update([
                            'status' => AccountStatus::AVAILABLE,
                            'order_id' => null,
                            'rented_until' => null,
                        ]);
                }

                $order->account_id = $newAccount->id;
            }

            $assignedAccount = null;
            $now = now();
            $durationHours = max(1, (int) $variant->duration_hours);
            $accessExpiresAt = (clone $now)->addHours($durationHours);

            if ($order->account_id) {
                $assignedAccount = ProductAccount::where('id', $order->account_id)
                    ->lockForUpdate()
                    ->first();

                if ($assignedAccount) {
                    if ($order->order_type === OrderType::BUY) {
                        $assignedAccount->update([
                            'status' => AccountStatus::SOLD,
                            'order_id' => $order->id,
                            'rented_until' => null,
                        ]);
                    } else {
                        $assignedAccount->update([
                            'status' => AccountStatus::RENTED,
                            'order_id' => $order->id,
                            'rented_until' => $accessExpiresAt,
                        ]);
                    }
                }
            }

            $from = $order->status;
            $deliveryType = $variant->delivery_type ?? DeliveryType::STOCK;

            $fulfillmentStatus = $fulfillmentStatusInput 
                ? (is_string($fulfillmentStatusInput) ? FulfillmentStatus::tryFrom($fulfillmentStatusInput) : $fulfillmentStatusInput)
                : null;

            if (! $fulfillmentStatus) {
                $fulfillmentStatus = match ($deliveryType) {
                    DeliveryType::STOCK => FulfillmentStatus::DELIVERED,
                    DeliveryType::INVITE => ! empty($deliveryLink) ? FulfillmentStatus::INVITE_SENT : FulfillmentStatus::AWAITING_ACTION,
                    DeliveryType::MANUAL => (! empty($deliveryLink) || ! empty($deliveryMessage)) ? FulfillmentStatus::DONE : FulfillmentStatus::AWAITING_ACTION,
                };
            }

            $isFulfilled = $deliveryType === DeliveryType::STOCK || ! empty($deliveryLink) || ! empty($deliveryMessage);

            $order->update([
                'account_id' => $assignedAccount?->id,
                'status' => OrderStatus::PAID,
                'fulfillment_status' => $fulfillmentStatus,
                'delivery_link' => $deliveryLink,
                'delivery_message' => $deliveryMessage,
                'fulfilled_at' => $isFulfilled ? $now : null,
                'paid_at' => $now,
                'access_starts_at' => $now,
                'access_expires_at' => $variant->duration_hours ? $accessExpiresAt : null,
            ]);

            $eventNote = 'Pembayaran diverifikasi.';
            if ($deliveryType === DeliveryType::STOCK) {
                $eventNote = 'Pembayaran diverifikasi dan unit stok akun dikirimkan ke pembeli.';
            } elseif ($deliveryType === DeliveryType::INVITE) {
                $eventNote = ! empty($deliveryLink) 
                    ? 'Pembayaran diverifikasi dan link undangan aktivasi telah dikirimkan ke pembeli.' 
                    : 'Pembayaran diverifikasi. Menunggu admin memproses undangan aktivasi.';
            } else {
                $eventNote = (! empty($deliveryLink) || ! empty($deliveryMessage))
                    ? 'Pembayaran diverifikasi dan detail pengiriman telah dikirimkan ke pembeli.'
                    : 'Pembayaran diverifikasi. Menunggu pemrosesan manual oleh admin.';
            }

            $order->events()->create([
                'from_status' => $from,
                'to_status' => OrderStatus::PAID,
                'actor' => $actor,
                'note' => $eventNote,
            ]);

            return $order->fresh(['product', 'variant', 'account']);
        });

        try {
            app(\App\Services\WhatsApp\WhatsAppBotService::class)->notifyOrderCustomer($freshOrder, 'approved');
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('[WhatsAppNotify] Failed to notify customer on approve: ' . $e->getMessage());
        }

        return $freshOrder;
    }
}
