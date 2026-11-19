<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PwaIconService
{
    /**
     * Generate PWA icons from current settings or a specific image path.
     */
    public function generateFromSetting(): bool
    {
        $setting = Setting::current();
        if (!$setting->store_favicon_path) {
            return false;
        }

        $relativePath = Str::after($setting->store_favicon_path, '/storage/');
        $fullPath = Storage::disk('public')->path($relativePath);

        if (!file_exists($fullPath)) {
            Log::warning("[PwaIconService] Favicon file not found on disk: {$fullPath}");
            return false;
        }

        return $this->generateFromFile($fullPath);
    }

    /**
     * Generate 192x192, 512x512, maskable, admin, and apple-touch icons.
     */
    public function generateFromFile(string $sourcePath): bool
    {
        if (!file_exists($sourcePath) || !extension_loaded('gd')) {
            Log::warning("[PwaIconService] Source missing or GD extension not loaded.");
            return false;
        }

        $imageInfo = @getimagesize($sourcePath);
        if (!$imageInfo) {
            Log::warning("[PwaIconService] Invalid image file at {$sourcePath}");
            return false;
        }

        $mime = $imageInfo['mime'] ?? '';
        $srcWidth = $imageInfo[0];
        $srcHeight = $imageInfo[1];

        $src = null;
        switch ($mime) {
            case 'image/webp':
                if (function_exists('imagecreatefromwebp')) {
                    $src = @imagecreatefromwebp($sourcePath);
                }
                break;
            case 'image/png':
                $src = @imagecreatefrompng($sourcePath);
                break;
            case 'image/jpeg':
                $src = @imagecreatefromjpeg($sourcePath);
                break;
            case 'image/gif':
                $src = @imagecreatefromgif($sourcePath);
                break;
        }

        if (!$src) {
            Log::warning("[PwaIconService] Unsupported or unreadable image mime: {$mime}");
            return false;
        }

        imagealphablending($src, true);
        imagesavealpha($src, true);

        $publicDir = public_path();

        // 1. pwa-192.png (192x192 transparent PNG)
        $this->generateStandardIcon($src, $srcWidth, $srcHeight, 192, 192, $publicDir . '/pwa-192.png');

        // 2. pwa-512.png (512x512 transparent PNG)
        $this->generateStandardIcon($src, $srcWidth, $srcHeight, 512, 512, $publicDir . '/pwa-512.png');

        // 3. pwa-512-maskable.png (512x512 with safe area background #123C47 dark teal)
        $this->generateMaskableIcon($src, $srcWidth, $srcHeight, 512, 512, $publicDir . '/pwa-512-maskable.png');

        // 4. pwa-admin-192.png (192x192 with Dark Zinc #09090B background + Teal accent badge)
        $this->generateAdminIcon($src, $srcWidth, $srcHeight, 192, 192, $publicDir . '/pwa-admin-192.png');

        // 5. pwa-admin-512.png (512x512 with Dark Zinc #09090B background + Teal accent badge)
        $this->generateAdminIcon($src, $srcWidth, $srcHeight, 512, 512, $publicDir . '/pwa-admin-512.png');

        // 6. apple-touch-icon.png (180x180 transparent PNG)
        $this->generateStandardIcon($src, $srcWidth, $srcHeight, 180, 180, $publicDir . '/apple-touch-icon.png');

        imagedestroy($src);
        return true;
    }

    protected function generateStandardIcon($src, int $srcW, int $srcH, int $targetW, int $targetH, string $destPath): void
    {
        $canvas = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
        imagefilledrectangle($canvas, 0, 0, $targetW, $targetH, $transparent);
        imagecopyresampled($canvas, $src, 0, 0, 0, 0, $targetW, $targetH, $srcW, $srcH);
        imagepng($canvas, $destPath, 9);
        imagedestroy($canvas);
    }

    protected function generateMaskableIcon($src, int $srcW, int $srcH, int $targetW, int $targetH, string $destPath): void
    {
        $canvas = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($canvas, true);
        imagesavealpha($canvas, true);

        // Dark teal background matching brand accent
        $bg = imagecolorallocate($canvas, 18, 60, 71);
        imagefilledrectangle($canvas, 0, 0, $targetW, $targetH, $bg);

        // Center within 80% safe zone
        $iconSize = (int) ($targetW * 0.80);
        $offset = (int) (($targetW - $iconSize) / 2);
        imagecopyresampled($canvas, $src, $offset, $offset, 0, 0, $iconSize, $iconSize, $srcW, $srcH);

        imagepng($canvas, $destPath, 9);
        imagedestroy($canvas);
    }

    protected function generateAdminIcon($src, int $srcW, int $srcH, int $targetW, int $targetH, string $destPath): void
    {
        $canvas = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($canvas, true);
        imagesavealpha($canvas, true);

        // #09090B Dark Zinc background
        $bg = imagecolorallocate($canvas, 9, 9, 11);
        imagefilledrectangle($canvas, 0, 0, $targetW, $targetH, $bg);

        // Icon scaled inside (approx 72% size, slightly raised)
        $iconSize = (int) ($targetW * 0.72);
        $offsetX = (int) (($targetW - $iconSize) / 2);
        $offsetY = (int) ($targetH * 0.08);
        imagecopyresampled($canvas, $src, $offsetX, $offsetY, 0, 0, $iconSize, $iconSize, $srcW, $srcH);

        // Bottom accent bar (#14B8A6 Teal)
        $accent = imagecolorallocate($canvas, 20, 184, 166);
        $barHeight = max(4, (int) ($targetH * 0.04));
        $barMarginX = (int) ($targetW * 0.20);
        $barY = (int) ($targetH * 0.87);
        imagefilledrectangle($canvas, $barMarginX, $barY, $targetW - $barMarginX, $barY + $barHeight, $accent);

        imagepng($canvas, $destPath, 9);
        imagedestroy($canvas);
    }
}
