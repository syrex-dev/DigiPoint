<?php

namespace Tests\Feature;

use App\Enums\RbacPermission;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminRbacTest extends TestCase
{
    use RefreshDatabase;

    protected User $owner;
    protected User $admin;
    protected User $restrictedAdmin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create([
            'name' => 'Toko Owner',
            'email' => 'owner@digipoint.test',
            'is_admin' => true,
            'role' => UserRole::OWNER,
            'is_active' => true,
        ]);

        $this->admin = User::factory()->create([
            'name' => 'Operator Admin',
            'email' => 'admin@digipoint.test',
            'is_admin' => true,
            'role' => UserRole::ADMIN,
            'is_active' => true,
            'permissions' => RbacPermission::defaultAdminPermissions(),
        ]);

        $this->restrictedAdmin = User::factory()->create([
            'name' => 'Viewer Only',
            'email' => 'viewer@digipoint.test',
            'is_admin' => true,
            'role' => UserRole::ADMIN,
            'is_active' => true,
            'permissions' => [RbacPermission::ORDERS_VIEW->value],
        ]);
    }

    public function test_owner_can_access_users_management_page(): void
    {
        $this->actingAs($this->owner)
            ->get('/admin/users')
            ->assertOk();
    }

    public function test_standard_admin_without_users_manage_permission_is_forbidden_from_users_management(): void
    {
        $this->actingAs($this->admin)
            ->get('/admin/users')
            ->assertForbidden();
    }

    public function test_restricted_admin_can_access_allowed_module_but_forbidden_from_others(): void
    {
        // Allowed: orders.view
        $this->actingAs($this->restrictedAdmin)
            ->get('/admin/orders')
            ->assertOk();

        // Forbidden: products.view (not in permissions)
        $this->actingAs($this->restrictedAdmin)
            ->get('/admin/products')
            ->assertForbidden();

        // Forbidden: settings.manage (not in permissions)
        $this->actingAs($this->restrictedAdmin)
            ->get('/admin/settings')
            ->assertForbidden();
    }

    public function test_owner_can_create_new_admin_with_custom_permissions(): void
    {
        $response = $this->actingAs($this->owner)
            ->post('/admin/users', [
                'name' => 'Staf Baru',
                'email' => 'staf@digipoint.test',
                'password' => 'rahasia123',
                'role' => 'admin',
                'permissions' => [
                    RbacPermission::ORDERS_VIEW->value,
                    RbacPermission::ORDERS_PROCESS->value,
                ],
            ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('users', [
            'email' => 'staf@digipoint.test',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $newUser = User::where('email', 'staf@digipoint.test')->first();
        $this->assertTrue($newUser->hasPermission(RbacPermission::ORDERS_PROCESS));
        $this->assertFalse($newUser->hasPermission(RbacPermission::SETTINGS_MANAGE));
    }

    public function test_owner_can_update_admin_role_and_permissions(): void
    {
        $response = $this->actingAs($this->owner)
            ->put("/admin/users/{$this->restrictedAdmin->id}", [
                'name' => 'Viewer Promoted',
                'email' => 'viewer@digipoint.test',
                'role' => 'admin',
                'is_active' => true,
                'permissions' => [
                    RbacPermission::ORDERS_VIEW->value,
                    RbacPermission::PRODUCTS_VIEW->value,
                ],
            ]);

        $response->assertRedirect();
        $this->restrictedAdmin->refresh();

        $this->assertEquals('Viewer Promoted', $this->restrictedAdmin->name);
        $this->assertTrue($this->restrictedAdmin->hasPermission(RbacPermission::PRODUCTS_VIEW));
    }

    public function test_inactive_user_is_prevented_from_accessing_admin_panel(): void
    {
        $this->admin->update(['is_active' => false]);

        $this->actingAs($this->admin)
            ->get('/admin/orders')
            ->assertForbidden();
    }

    public function test_owner_can_access_products_index_and_create_pages(): void
    {
        $this->actingAs($this->owner)
            ->get('/admin/products')
            ->assertOk();

        $this->actingAs($this->owner)
            ->get('/admin/products/create')
            ->assertOk();
    }

    public function test_owner_cannot_delete_own_account_or_sole_owner_account(): void
    {
        $response = $this->actingAs($this->owner)
            ->delete("/admin/users/{$this->owner->id}");

        $response->assertSessionHasErrors(['error']);
        $this->assertDatabaseHas('users', ['id' => $this->owner->id]);
    }
}
