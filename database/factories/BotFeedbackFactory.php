<?php

namespace Database\Factories;

use App\Models\BotFeedback;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BotFeedback>
 */
class BotFeedbackFactory extends Factory
{
    protected $model = BotFeedback::class;

    public function definition(): array
    {
        return [
            'telegram_user_id' => (string) fake()->numberBetween(1000000, 9999999),
            'telegram_username' => fake()->userName(),
            'sender_name' => fake()->name(),
            'category' => fake()->randomElement(['ISSUE_REPORT', 'ORDER_INQUIRY', 'FEEDBACK', 'GENERAL']),
            'invoice_code' => null,
            'order_id' => null,
            'message' => fake()->sentence(8),
            'bot_response' => fake()->sentence(12),
            'status' => 'AUTO_RESOLVED',
            'admin_note' => null,
        ];
    }
}
