<?php

namespace App\Models;

use App\Enums\RbacPermission;
use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password', 'is_admin', 'role', 'is_active', 'permissions'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'role' => UserRole::class,
            'is_active' => 'boolean',
            'permissions' => 'array',
            /* @chisel-2fa */
            'two_factor_confirmed_at' => 'datetime',
            /* @end-chisel-2fa */
        ];
    }

    /**
     * Determine if user is Owner (superuser with full system permissions).
     */
    public function isOwner(): bool
    {
        if (! $this->is_admin && empty($this->role)) {
            return false;
        }

        if ($this->role === null && $this->is_admin) {
            return true;
        }

        $roleValue = $this->role instanceof UserRole ? $this->role->value : (string) $this->role;
        return $roleValue === UserRole::OWNER->value;
    }

    /**
     * Determine if user is Admin / Operator.
     */
    public function isAdminRole(): bool
    {
        $roleValue = $this->role instanceof UserRole ? $this->role->value : (string) $this->role;
        return $roleValue === UserRole::ADMIN->value;
    }

    /**
     * Check if user matches a specific role.
     */
    public function hasRole(UserRole|string $role): bool
    {
        $roleValue = $role instanceof UserRole ? $role->value : $role;
        $currentRole = $this->role instanceof UserRole ? $this->role->value : (string) $this->role;
        return $currentRole === $roleValue;
    }

    /**
     * Check if user has a specific permission.
     * Owner always has all permissions without restriction.
     */
    public function hasPermission(RbacPermission|string $permission): bool
    {
        if ($this->is_active === false) {
            return false;
        }

        if ($this->isOwner()) {
            return true;
        }

        $permKey = $permission instanceof RbacPermission ? $permission->value : $permission;

        // If user has custom permissions assigned
        if (is_array($this->permissions)) {
            return in_array($permKey, $this->permissions, true);
        }

        // Default admin permissions for admin role or is_admin
        if ($this->is_admin || $this->isAdminRole()) {
            return in_array($permKey, RbacPermission::defaultAdminPermissions(), true);
        }

        return false;
    }

    /**
     * Get all active permissions for this user (or ['*'] for Owner).
     *
     * @return string[]
     */
    public function getAllPermissions(): array
    {
        if ($this->isOwner()) {
            return ['*'];
        }

        if (is_array($this->permissions)) {
            return $this->permissions;
        }

        return RbacPermission::defaultAdminPermissions();
    }
}
