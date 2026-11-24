<?php

namespace App\Http\Controllers\Admin;

use App\Enums\RbacPermission;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $query = User::query();

        if ($request->filled('search')) {
            $search = trim($request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('role')) {
            $query->where('role', $request->input('role'));
        }

        if ($request->filled('status')) {
            $query->where('is_active', $request->input('status') === 'active');
        }

        $users = $query->orderByRaw("CASE WHEN role = 'owner' THEN 0 ELSE 1 END")
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString()
            ->through(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role instanceof UserRole ? $u->role->value : (string) $u->role,
                'role_label' => $u->role instanceof UserRole ? $u->role->label() : ucfirst((string) $u->role),
                'is_owner' => $u->isOwner(),
                'is_active' => (bool) $u->is_active,
                'permissions' => $u->permissions ?? ($u->isOwner() ? ['*'] : RbacPermission::defaultAdminPermissions()),
                'permissions_count' => $u->isOwner() ? count(RbacPermission::allValues()) : (is_array($u->permissions) ? count($u->permissions) : count(RbacPermission::defaultAdminPermissions())),
                'created_at' => $u->created_at?->format('d M Y, H:i'),
                'is_self' => $u->id === auth()->id(),
            ]);

        $roles = [
            [
                'value' => UserRole::OWNER->value,
                'label' => UserRole::OWNER->label(),
                'description' => 'Akses penuh tanpa batas ke seluruh fitur toko, pengaturan sensitif, keuangan, dan manajemen tim.',
            ],
            [
                'value' => UserRole::ADMIN->value,
                'label' => UserRole::ADMIN->label(),
                'description' => 'Akses operasional toko dengan hak akses dinamis yang dapat disesuaikan per modul.',
            ],
        ];

        return Inertia::render('admin/users/Index', [
            'users' => $users,
            'filters' => [
                'search' => $request->input('search', ''),
                'role' => $request->input('role', ''),
                'status' => $request->input('status', ''),
            ],
            'roles' => $roles,
            'permissionGroups' => RbacPermission::groups(),
            'defaultAdminPermissions' => RbacPermission::defaultAdminPermissions(),
            'allPermissions' => RbacPermission::allValues(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', 'string', Rule::in(['owner', 'admin'])],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', Rule::in(RbacPermission::allValues())],
        ], [
            'name.required' => 'Nama lengkap pengguna wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.unique' => 'Alamat email ini sudah terdaftar.',
            'password.required' => 'Password akun wajib diisi.',
            'password.min' => 'Password minimal terdiri dari 8 karakter.',
            'role.required' => 'Peran (Role) pengguna wajib dipilih.',
        ]);

        $role = $validated['role'];
        $permissions = $role === 'owner' ? null : ($validated['permissions'] ?? RbacPermission::defaultAdminPermissions());

        User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'is_admin' => true,
            'role' => $role,
            'is_active' => true,
            'permissions' => $permissions,
        ]);

        return back()->with('success', "Akun {$role} untuk {$validated['name']} berhasil dibuat!");
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8'],
            'role' => ['required', 'string', Rule::in(['owner', 'admin'])],
            'is_active' => ['required', 'boolean'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string', Rule::in(RbacPermission::allValues())],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.unique' => 'Alamat email ini sudah digunakan oleh akun lain.',
            'password.min' => 'Password baru minimal 8 karakter.',
        ]);

        // Guard: Prevent locking out the system
        if ($user->isOwner() && $validated['role'] !== 'owner') {
            $otherOwnersCount = User::where('role', 'owner')->where('id', '!=', $user->id)->where('is_active', true)->count();
            if ($otherOwnersCount === 0) {
                return back()->withErrors(['role' => 'Tidak dapat mengubah peran. Sistem harus memiliki minimal satu Owner yang aktif.']);
            }
        }

        if ($user->id === auth()->id() && ! $validated['is_active']) {
            return back()->withErrors(['is_active' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.']);
        }

        if ($user->isOwner() && ! $validated['is_active']) {
            $otherOwnersCount = User::where('role', 'owner')->where('id', '!=', $user->id)->where('is_active', true)->count();
            if ($otherOwnersCount === 0) {
                return back()->withErrors(['is_active' => 'Tidak dapat menonaktifkan satu-satunya akun Owner yang aktif.']);
            }
        }

        $role = $validated['role'];
        $permissions = $role === 'owner' ? null : ($validated['permissions'] ?? RbacPermission::defaultAdminPermissions());

        $updateData = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $role,
            'is_active' => (bool) $validated['is_active'],
            'permissions' => $permissions,
        ];

        if (! empty($validated['password'])) {
            $updateData['password'] = Hash::make($validated['password']);
        }

        $user->update($updateData);

        return back()->with('success', "Data pengguna {$user->name} berhasil diperbarui.");
    }

    public function destroy(User $user): RedirectResponse
    {
        if ($user->id === auth()->id()) {
            return back()->withErrors(['error' => 'Anda tidak dapat menghapus akun Anda sendiri.']);
        }

        if ($user->isOwner()) {
            $otherOwnersCount = User::where('role', 'owner')->where('id', '!=', $user->id)->count();
            if ($otherOwnersCount === 0) {
                return back()->withErrors(['error' => 'Tidak dapat menghapus satu-satunya akun Owner pada sistem.']);
            }
        }

        $userName = $user->name;
        $user->delete();

        return back()->with('success', "Akun {$userName} berhasil dihapus.");
    }

    public function toggleStatus(User $user): RedirectResponse
    {
        if ($user->id === auth()->id()) {
            return back()->withErrors(['error' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.']);
        }

        if ($user->isOwner() && $user->is_active) {
            $otherActiveOwners = User::where('role', 'owner')->where('id', '!=', $user->id)->where('is_active', true)->count();
            if ($otherActiveOwners === 0) {
                return back()->withErrors(['error' => 'Tidak dapat menonaktifkan satu-satunya akun Owner yang aktif.']);
            }
        }

        $newStatus = ! $user->is_active;
        $user->update(['is_active' => $newStatus]);

        $statusText = $newStatus ? 'diaktifkan' : 'dinonaktifkan';
        return back()->with('success', "Akun {$user->name} berhasil {$statusText}.");
    }
}
