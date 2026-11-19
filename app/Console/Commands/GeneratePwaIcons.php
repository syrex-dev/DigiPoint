<?php

namespace App\Console\Commands;

use App\Services\PwaIconService;
use Illuminate\Console\Command;

class GeneratePwaIcons extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pwa:generate-icons {--file= : Path to specific source image}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Generate PWA icons (192, 512, maskable, admin, apple-touch) from favicon or source image';

    /**
     * Execute the console command.
     */
    public function handle(PwaIconService $service): int
    {
        $filePath = $this->option('file');

        if ($filePath) {
            $this->info("Generating PWA icons from file: {$filePath}");
            $success = $service->generateFromFile($filePath);
        } else {
            $this->info('Generating PWA icons from current store favicon setting...');
            $success = $service->generateFromSetting();
        }

        if ($success) {
            $this->info('Successfully generated all PWA icons in public/ directory.');
            return self::SUCCESS;
        }

        $this->error('Failed to generate PWA icons. Please check that a valid favicon exists.');
        return self::FAILURE;
    }
}
