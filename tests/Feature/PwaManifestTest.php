<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PwaManifestTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_pwa_manifest_returns_correct_json_and_headers(): void
    {
        $response = $this->get('/manifest.webmanifest');

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        $response->assertJson([
            'id' => '/',
            'start_url' => '/',
            'display' => 'standalone',
        ]);

        $json = $response->json();
        $this->assertArrayHasKey('icons', $json);
        $this->assertNotEmpty($json['icons']);
        $this->assertArrayHasKey('shortcuts', $json);
    }

    public function test_admin_pwa_manifest_via_query_role(): void
    {
        $response = $this->get('/manifest.webmanifest?role=admin');

        $response->assertStatus(200);
        $response->assertJson([
            'id' => '/admin',
            'start_url' => '/admin',
            'display' => 'standalone',
        ]);

        $json = $response->json();
        $this->assertStringContainsString('Admin', $json['name']);
        $this->assertStringStartsWith('/pwa-admin-192.png', $json['icons'][0]['src']);
    }

    public function test_admin_pwa_manifest_when_authenticated_as_admin(): void
    {
        $admin = User::factory()->create([
            'is_admin' => true,
        ]);

        $response = $this->actingAs($admin)->get('/manifest.webmanifest');

        $response->assertStatus(200);
        $response->assertJson([
            'id' => '/admin',
            'start_url' => '/admin',
        ]);
    }

    public function test_manifest_json_alias_works(): void
    {
        $response = $this->get('/manifest.json');
        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }

    public function test_pwa_static_assets_exist(): void
    {
        $this->assertFileExists(public_path('sw.js'));
        $this->assertFileExists(public_path('offline.html'));
        $this->assertFileExists(public_path('pwa-192.png'));
        $this->assertFileExists(public_path('pwa-512.png'));
        $this->assertFileExists(public_path('pwa-admin-192.png'));
        $this->assertFileExists(public_path('pwa-admin-512.png'));
    }
}
