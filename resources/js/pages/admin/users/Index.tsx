import React, { useState, useMemo } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { AdminLayout } from '@/layouts/AdminLayout';
import { PageHeader } from '@/components/admin/PageHeader';
import { Switch } from '@/components/ui/switch';
import {
    Users,
    ShieldCheck,
    ShieldAlert,
    Plus,
    Edit2,
    Trash2,
    Search,
    Check,
    X,
    RotateCcw,
    Lock,
    Crown,
    CheckSquare,
    Square,
    ChevronRight,
    AlertCircle,
    UserCheck,
    UserX,
} from 'lucide-react';

interface UserItem {
    id: number;
    name: string;
    email: string;
    role: 'owner' | 'admin' | string;
    role_label: string;
    is_owner: boolean;
    is_active: boolean;
    permissions: string[];
    permissions_count: number;
    created_at: string;
    is_self: boolean;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface PermissionItem {
    key: string;
    label: string;
    description: string;
}

interface PermissionGroup {
    name: string;
    description: string;
    permissions: PermissionItem[];
}

interface UsersIndexProps {
    users: {
        data: UserItem[];
        links: PaginationLink[];
        current_page: number;
        last_page: number;
        total: number;
    };
    filters: {
        search: string;
        role: string;
        status: string;
    };
    roles: {
        value: string;
        label: string;
        description: string;
    }[];
    permissionGroups: Record<string, PermissionGroup>;
    defaultAdminPermissions: string[];
    allPermissions: string[];
}

export default function UsersIndex({
    users,
    filters,
    roles,
    permissionGroups,
    defaultAdminPermissions,
    allPermissions,
}: UsersIndexProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [roleFilter, setRoleFilter] = useState(filters.role || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || '');

    // Modals state
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserItem | null>(null);
    const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
    const [inspectingPermissionsUser, setInspectingPermissionsUser] = useState<UserItem | null>(null);

    // Create Form
    const createForm = useForm({
        name: '',
        email: '',
        password: '',
        role: 'admin',
        permissions: [...defaultAdminPermissions],
    });

    // Edit Form
    const editForm = useForm({
        name: '',
        email: '',
        password: '',
        role: 'admin',
        is_active: true,
        permissions: [] as string[],
    });

    // Handle Search / Filter submission
    const applyFilters = (newSearch?: string, newRole?: string, newStatus?: string) => {
        router.get(
            '/admin/users',
            {
                search: newSearch !== undefined ? newSearch : search,
                role: newRole !== undefined ? newRole : roleFilter,
                status: newStatus !== undefined ? newStatus : statusFilter,
            },
            {
                preserveState: true,
                replace: true,
            }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters(search);
    };

    // Open Create Modal
    const handleOpenCreate = () => {
        createForm.reset();
        createForm.setData({
            name: '',
            email: '',
            password: '',
            role: 'admin',
            permissions: [...defaultAdminPermissions],
        });
        createForm.clearErrors();
        setIsCreateOpen(true);
    };

    // Submit Create
    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/admin/users', {
            preserveScroll: true,
            onSuccess: () => {
                setIsCreateOpen(false);
                createForm.reset();
            },
        });
    };

    // Open Edit Modal
    const handleOpenEdit = (user: UserItem) => {
        setEditingUser(user);
        editForm.setData({
            name: user.name,
            email: user.email,
            password: '',
            role: user.role,
            is_active: user.is_active,
            permissions: Array.isArray(user.permissions) && !user.is_owner
                ? [...user.permissions]
                : [...defaultAdminPermissions],
        });
        editForm.clearErrors();
    };

    // Submit Edit
    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingUser) return;
        editForm.put(`/admin/users/${editingUser.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingUser(null);
                editForm.reset();
            },
        });
    };

    // Toggle Status
    const handleToggleStatus = (user: UserItem) => {
        router.patch(`/admin/users/${user.id}/status`, {}, {
            preserveScroll: true,
        });
    };

    // Confirm Delete
    const handleDelete = () => {
        if (!deletingUser) return;
        router.delete(`/admin/users/${deletingUser.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setDeletingUser(null);
            },
        });
    };

    // Permission helpers for Create Form
    const toggleCreatePermission = (permKey: string) => {
        const current = createForm.data.permissions;
        if (current.includes(permKey)) {
            createForm.setData('permissions', current.filter((k) => k !== permKey));
        } else {
            createForm.setData('permissions', [...current, permKey]);
        }
    };

    const toggleCreateGroup = (groupKeys: string[]) => {
        const current = createForm.data.permissions;
        const allInGroupSelected = groupKeys.every((k) => current.includes(k));
        if (allInGroupSelected) {
            createForm.setData(
                'permissions',
                current.filter((k) => !groupKeys.includes(k))
            );
        } else {
            const next = Array.from(new Set([...current, ...groupKeys]));
            createForm.setData('permissions', next);
        }
    };

    // Permission helpers for Edit Form
    const toggleEditPermission = (permKey: string) => {
        const current = editForm.data.permissions;
        if (current.includes(permKey)) {
            editForm.setData('permissions', current.filter((k) => k !== permKey));
        } else {
            editForm.setData('permissions', [...current, permKey]);
        }
    };

    const toggleEditGroup = (groupKeys: string[]) => {
        const current = editForm.data.permissions;
        const allInGroupSelected = groupKeys.every((k) => current.includes(k));
        if (allInGroupSelected) {
            editForm.setData(
                'permissions',
                current.filter((k) => !groupKeys.includes(k))
            );
        } else {
            const next = Array.from(new Set([...current, ...groupKeys]));
            editForm.setData('permissions', next);
        }
    };

    return (
        <AdminLayout>
            <Head title="Tim & Hak Akses" />

            <div className="space-y-6">
                {/* Header Section */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <PageHeader
                        title="Tim & Hak Akses"
                        description="Kelola akun staf operasional, tetapkan peran Owner atau Admin, dan atur izin akses modular secara dinamis."
                    />
                    <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-accent text-on-accent text-sm font-semibold hover:bg-accent/90 transition-colors shadow-xs cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Tambah Anggota</span>
                    </button>
                </div>

                {/* Filter and Search Bar */}
                <div className="bg-surface border border-border rounded-xl p-4 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    <form onSubmit={handleSearchSubmit} className="relative flex-1">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-3" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama atau email anggota tim..."
                            className="w-full pl-9 pr-4 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text placeholder:text-text-3 focus:outline-none focus:border-accent transition-colors"
                        />
                    </form>

                    <div className="flex items-center gap-2 shrink-0">
                        <select
                            value={roleFilter}
                            onChange={(e) => {
                                setRoleFilter(e.target.value);
                                applyFilters(undefined, e.target.value, undefined);
                            }}
                            className="px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent transition-colors cursor-pointer"
                        >
                            <option value="">Semua Peran</option>
                            <option value="owner">Owner</option>
                            <option value="admin">Admin</option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                applyFilters(undefined, undefined, e.target.value);
                            }}
                            className="px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent transition-colors cursor-pointer"
                        >
                            <option value="">Semua Status</option>
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                        </select>

                        {(search || roleFilter || statusFilter) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    setRoleFilter('');
                                    setStatusFilter('');
                                    applyFilters('', '', '');
                                }}
                                className="p-2 text-text-2 hover:text-text hover:bg-surface-hover rounded-lg border border-border transition-colors cursor-pointer"
                                title="Reset filter"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Users List Table */}
                <div className="bg-surface border border-border rounded-xl shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-surface-2 border-b border-border text-xs uppercase tracking-wider text-text-2">
                                <tr>
                                    <th className="px-4 py-3.5 font-semibold">Pengguna</th>
                                    <th className="px-4 py-3.5 font-semibold">Peran</th>
                                    <th className="px-4 py-3.5 font-semibold">Hak Akses Modul</th>
                                    <th className="px-4 py-3.5 font-semibold">Status Akun</th>
                                    <th className="px-4 py-3.5 font-semibold">Terdaftar</th>
                                    <th className="px-4 py-3.5 font-semibold text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {users.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-12 text-center text-text-3">
                                            <Users className="w-8 h-8 mx-auto mb-2 text-text-3 opacity-60" />
                                            <p className="font-medium text-text-2">Tidak ada pengguna ditemukan</p>
                                            <p className="text-xs text-text-3 mt-1">Coba sesuaikan kata kunci pencarian atau filter peran.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    users.data.map((user) => (
                                        <tr key={user.id} className="hover:bg-surface-hover/50 transition-colors">
                                            {/* Name & Email */}
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-full bg-accent/10 border border-accent/30 text-accent-text flex items-center justify-center font-bold text-xs shrink-0">
                                                        {user.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-semibold text-text truncate max-w-[160px] sm:max-w-xs">{user.name}</span>
                                                            {user.is_self && (
                                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-accent/10 text-accent-text border border-accent/30">
                                                                    Anda
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className="text-xs text-text-3 block truncate max-w-[180px] sm:max-w-xs">{user.email}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Role */}
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                {user.is_owner ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-warning/10 text-warning border border-warning/30">
                                                        <Crown className="w-3.5 h-3.5 shrink-0" />
                                                        <span>Owner</span>
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-accent/10 text-accent-text border border-accent/30">
                                                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                                        <span>Admin</span>
                                                    </span>
                                                )}
                                            </td>

                                            {/* Permissions */}
                                            <td className="px-4 py-3.5">
                                                {user.is_owner ? (
                                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-warning">
                                                        <ShieldCheck className="w-3.5 h-3.5" />
                                                        <span>Akses Penuh Superuser</span>
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setInspectingPermissionsUser(user)}
                                                        className="inline-flex items-center gap-1.5 text-xs text-text-2 hover:text-accent-text hover:underline cursor-pointer group"
                                                    >
                                                        <span className="font-mono font-medium">
                                                            {user.permissions_count} / {allPermissions.length} Izin
                                                        </span>
                                                        <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                                                    </button>
                                                )}
                                            </td>

                                            {/* Status Toggle */}
                                            <td className="px-4 py-3.5 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    <Switch
                                                        checked={user.is_active}
                                                        onCheckedChange={() => handleToggleStatus(user)}
                                                        disabled={user.is_self}
                                                        aria-label={`Ubah status ${user.name}`}
                                                    />
                                                    <span className={`text-xs font-medium ${user.is_active ? 'text-text' : 'text-text-3'}`}>
                                                        {user.is_active ? 'Aktif' : 'Nonaktif'}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Created At */}
                                            <td className="px-4 py-3.5 whitespace-nowrap text-xs text-text-3">
                                                {user.created_at}
                                            </td>

                                            {/* Actions */}
                                            <td className="px-4 py-3.5 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEdit(user)}
                                                        className="p-1.5 text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                                                        title="Edit data dan izin akses"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingUser(user)}
                                                        disabled={user.is_self}
                                                        className={`p-1.5 rounded-md transition-colors ${
                                                            user.is_self
                                                                ? 'text-text-3/40 cursor-not-allowed'
                                                                : 'text-text-2 hover:text-danger hover:bg-danger/10 cursor-pointer'
                                                        }`}
                                                        title={user.is_self ? 'Anda tidak dapat menghapus akun Anda sendiri' : 'Hapus akun anggota'}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {users.links.length > 3 && (
                        <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-text-2">
                            <span>Total {users.total} anggota tim</span>
                            <div className="flex items-center gap-1">
                                {users.links.map((link, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        disabled={!link.url}
                                        onClick={() => {
                                            if (link.url) router.get(link.url, {}, { preserveState: true });
                                        }}
                                        className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${
                                            link.active
                                                ? 'bg-accent text-on-accent font-semibold'
                                                : link.url
                                                ? 'text-text-2 hover:text-text hover:bg-surface-hover'
                                                : 'text-text-3 opacity-40 cursor-not-allowed'
                                        }`}
                                        dangerouslySetInnerHTML={{ __html: link.label }}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL: Tambah Pengguna Baru */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0 bg-surface-2/50">
                            <div>
                                <h3 className="text-base font-bold text-text">Tambah Anggota Tim Baru</h3>
                                <p className="text-xs text-text-3 mt-0.5">Buat akun untuk pemilik atau staf admin dengan kredensial masuk.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsCreateOpen(false)}
                                className="p-1.5 text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Content */}
                        <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                            {/* Nama Lengkap */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Nama Lengkap <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    placeholder="Contoh: Budi Santoso"
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {createForm.errors.name && (
                                    <p className="text-xs text-danger mt-1">{createForm.errors.name}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Alamat Email <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={createForm.data.email}
                                    onChange={(e) => createForm.setData('email', e.target.value)}
                                    placeholder="admin@digipoint.web.id"
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {createForm.errors.email && (
                                    <p className="text-xs text-danger mt-1">{createForm.errors.email}</p>
                                )}
                            </div>

                            {/* Password */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Password Akun <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="password"
                                    required
                                    minLength={8}
                                    value={createForm.data.password}
                                    onChange={(e) => createForm.setData('password', e.target.value)}
                                    placeholder="Minimal 8 karakter kombinasi aman"
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {createForm.errors.password && (
                                    <p className="text-xs text-danger mt-1">{createForm.errors.password}</p>
                                )}
                            </div>

                            {/* Role Selection */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-2">
                                    Pilih Peran Akun <span className="text-danger">*</span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {roles.map((r) => {
                                        const isSelected = createForm.data.role === r.value;
                                        const isOwnerRole = r.value === 'owner';
                                        return (
                                            <div
                                                key={r.value}
                                                onClick={() => createForm.setData('role', r.value)}
                                                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors relative flex flex-col justify-between ${
                                                    isSelected
                                                        ? isOwnerRole
                                                            ? 'border-warning bg-warning/10'
                                                            : 'border-accent bg-accent/10'
                                                        : 'border-border bg-surface-2 hover:bg-surface-hover'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <div className="flex items-center gap-2">
                                                        {isOwnerRole ? (
                                                            <Crown className="w-4 h-4 text-warning" />
                                                        ) : (
                                                            <ShieldCheck className="w-4 h-4 text-accent-text" />
                                                        )}
                                                        <span className="font-semibold text-sm text-text">{r.label}</span>
                                                    </div>
                                                    {isSelected && (
                                                        <div className={`w-4 h-4 rounded-full flex items-center justify-center ${isOwnerRole ? 'bg-warning text-on-warning' : 'bg-accent text-on-accent'}`}>
                                                            <Check className="w-3 h-3" />
                                                        </div>
                                                    )}
                                                </div>
                                                <p className="text-xs text-text-3 mt-1 leading-relaxed">{r.description}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Owner Superuser Notice or Dynamic Permission Matrix */}
                            {createForm.data.role === 'owner' ? (
                                <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 flex items-start gap-3">
                                    <Crown className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                                    <div>
                                        <h4 className="text-sm font-bold text-text">Akses Penuh Superuser</h4>
                                        <p className="text-xs text-text-2 mt-0.5 leading-relaxed">
                                            Peran Owner otomatis memiliki seluruh hak akses sistem secara permanen tanpa perlu konfigurasi izin modular.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4 pt-2 border-t border-border">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div>
                                            <h4 className="text-sm font-bold text-text">Matriks Izin Akses Admin</h4>
                                            <p className="text-xs text-text-3">
                                                Centang modul yang diizinkan untuk staf ini ({createForm.data.permissions.length} dari {allPermissions.length} aktif).
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0 text-xs">
                                            <button
                                                type="button"
                                                onClick={() => createForm.setData('permissions', [...allPermissions])}
                                                className="px-2 py-1 rounded bg-surface-2 border border-border text-text hover:bg-surface-hover font-medium transition-colors"
                                            >
                                                Pilih Semua
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => createForm.setData('permissions', [])}
                                                className="px-2 py-1 rounded bg-surface-2 border border-border text-text hover:bg-surface-hover font-medium transition-colors"
                                            >
                                                Kosongkan
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => createForm.setData('permissions', [...defaultAdminPermissions])}
                                                className="px-2 py-1 rounded bg-accent/10 border border-accent/30 text-accent-text hover:bg-accent/20 font-medium transition-colors"
                                            >
                                                Reset Default
                                            </button>
                                        </div>
                                    </div>

                                    {/* Permission Groups */}
                                    <div className="space-y-3">
                                        {Object.entries(permissionGroups).map(([groupKey, group]) => {
                                            const groupKeys = group.permissions.map((p) => p.key);
                                            const allSelected = groupKeys.every((k) => createForm.data.permissions.includes(k));
                                            const someSelected = groupKeys.some((k) => createForm.data.permissions.includes(k)) && !allSelected;

                                            return (
                                                <div key={groupKey} className="border border-border rounded-xl bg-surface-2/40 overflow-hidden">
                                                    <div className="px-4 py-2.5 bg-surface-2 border-b border-border flex items-center justify-between">
                                                        <div>
                                                            <span className="font-semibold text-xs text-text">{group.name}</span>
                                                            <p className="text-[11px] text-text-3">{group.description}</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleCreateGroup(groupKeys)}
                                                            className="inline-flex items-center gap-1.5 text-xs text-text-2 hover:text-text font-medium cursor-pointer"
                                                        >
                                                            {allSelected ? (
                                                                <CheckSquare className="w-4 h-4 text-accent-text" />
                                                            ) : someSelected ? (
                                                                <div className="w-4 h-4 rounded border border-accent bg-accent/30 flex items-center justify-center text-[10px] text-accent-text font-bold">-</div>
                                                            ) : (
                                                                <Square className="w-4 h-4 text-text-3" />
                                                            )}
                                                            <span>Pilih Grup</span>
                                                        </button>
                                                    </div>
                                                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                        {group.permissions.map((perm) => {
                                                            const isChecked = createForm.data.permissions.includes(perm.key);
                                                            return (
                                                                <label
                                                                    key={perm.key}
                                                                    className={`flex items-start gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                                                                        isChecked
                                                                            ? 'border-accent/40 bg-accent/10'
                                                                            : 'border-border/60 bg-surface hover:bg-surface-hover'
                                                                    }`}
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        onChange={() => toggleCreatePermission(perm.key)}
                                                                        className="mt-0.5 rounded border-border text-accent focus:ring-accent shrink-0 cursor-pointer"
                                                                    />
                                                                    <div className="min-w-0">
                                                                        <div className="text-xs font-semibold text-text leading-tight">{perm.label}</div>
                                                                        <p className="text-[11px] text-text-3 mt-0.5 leading-snug">{perm.description}</p>
                                                                    </div>
                                                                </label>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Modal Actions */}
                            <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="px-4 py-2 rounded-lg border border-border text-sm font-semibold text-text-2 hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className="px-5 py-2 rounded-lg bg-accent text-on-accent text-sm font-semibold hover:bg-accent/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Anggota'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: Edit Pengguna */}
            {editingUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0 bg-surface-2/50">
                            <div>
                                <h3 className="text-base font-bold text-text">Edit Anggota: {editingUser.name}</h3>
                                <p className="text-xs text-text-3 mt-0.5">Sesuaikan informasi akun, status aktif, peran, atau matriks izin.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingUser(null)}
                                className="p-1.5 text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form Content */}
                        <form onSubmit={handleEditSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
                            {/* Nama Lengkap */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Nama Lengkap <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {editForm.errors.name && (
                                    <p className="text-xs text-danger mt-1">{editForm.errors.name}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Alamat Email <span className="text-danger">*</span>
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={editForm.data.email}
                                    onChange={(e) => editForm.setData('email', e.target.value)}
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {editForm.errors.email && (
                                    <p className="text-xs text-danger mt-1">{editForm.errors.email}</p>
                                )}
                            </div>

                            {/* Password Baru (Opsional) */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-1.5">
                                    Ganti Password <span className="text-text-3 font-normal">(opsional, biarkan kosong jika tidak ingin diubah)</span>
                                </label>
                                <input
                                    type="password"
                                    minLength={8}
                                    value={editForm.data.password}
                                    onChange={(e) => editForm.setData('password', e.target.value)}
                                    placeholder="Isi jika ingin mereset password"
                                    className="w-full px-3 py-2 text-sm bg-surface-2 border border-border rounded-lg text-text focus:outline-none focus:border-accent"
                                />
                                {editForm.errors.password && (
                                    <p className="text-xs text-danger mt-1">{editForm.errors.password}</p>
                                )}
                            </div>

                            {/* Status Akun */}
                            <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface-2/40">
                                <div>
                                    <span className="font-semibold text-xs text-text">Status Keaktifan Akun</span>
                                    <p className="text-[11px] text-text-3">Jika dinonaktifkan, akun ini akan langsung dikeluarkan dari sesi admin.</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Switch
                                        checked={editForm.data.is_active}
                                        onCheckedChange={(val) => editForm.setData('is_active', val)}
                                        disabled={editingUser.is_self}
                                    />
                                    <span className={`text-xs font-semibold ${editForm.data.is_active ? 'text-accent-text' : 'text-text-3'}`}>
                                        {editForm.data.is_active ? 'Aktif' : 'Nonaktif'}
                                    </span>
                                </div>
                            </div>
                            {editForm.errors.is_active && (
                                <p className="text-xs text-danger">{editForm.errors.is_active}</p>
                            )}

                            {/* Role Selection */}
                            <div>
                                <label className="block text-xs font-semibold text-text mb-2">
                                    Peran Akun <span className="text-danger">*</span>
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {roles.map((r) => {
                                        const isSelected = editForm.data.role === r.value;
                                        const isOwnerRole = r.value === 'owner';
                                        return (
                                            <div
                                                key={r.value}
                                                onClick={() => editForm.setData('role', r.value)}
                                                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-colors relative flex flex-col justify-between ${
                                                    isSelected
                                                        ? isOwnerRole
                                                            ? 'border-warning bg-warning/10'
                                                            : 'border-accent bg-accent/10'
                                                        : 'border-border bg-surface-2 hover:bg-surface-hover'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between mb-1">
                                                    <div className="flex items-center gap-2">
                                                        {isOwnerRole ? (
                                                            <Crown className="w-4 h-4 text-warning" />
                                                        ) : (
                                                            <ShieldCheck className="w-4 h-4 text-accent-text" />
                                                        )}
                                                        <span className="font-semibold text-sm text-text">{r.label}</span>
                                                    </div>
                                                    {isSelected && (
                                                        <div className={`w-4 h-4 rounded-full flex items-center justify-center ${isOwnerRole ? 'bg-warning text-on-warning' : 'bg-accent text-on-accent'}`}>
                                                            <Check className="w-3 h-3" />
                                                        </div>
                                                    )}
                                                </div>
                                                <p className="text-xs text-text-3 mt-1 leading-relaxed">{r.description}</p>
                                            </div>
                                        );
                                    })}
                                </div>
                                {editForm.errors.role && (
                                    <p className="text-xs text-danger mt-1">{editForm.errors.role}</p>
                                )}
                            </div>

                            {/* Owner Superuser Notice or Dynamic Permission Matrix */}
                            {editForm.data.role === 'owner' ? (
                                <div className="p-4 rounded-xl bg-warning/10 border border-warning/30 flex items-start gap-3">
                                    <Crown className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                                    <div>
                                        <h4 className="text-sm font-bold text-text">Akses Penuh Superuser</h4>
                                        <p className="text-xs text-text-2 mt-0.5 leading-relaxed">
                                            Peran Owner otomatis memiliki seluruh hak akses sistem secara permanen tanpa perlu konfigurasi izin modular.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4 pt-2 border-t border-border">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div>
                                            <h4 className="text-sm font-bold text-text">Matriks Izin Akses Admin</h4>
                                            <p className="text-xs text-text-3">
                                                Centang modul yang diizinkan untuk staf ini ({editForm.data.permissions.length} dari {allPermissions.length} aktif).
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0 text-xs">
                                            <button
                                                type="button"
                                                onClick={() => editForm.setData('permissions', [...allPermissions])}
                                                className="px-2 py-1 rounded bg-surface-2 border border-border text-text hover:bg-surface-hover font-medium transition-colors"
                                            >
                                                Pilih Semua
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => editForm.setData('permissions', [])}
                                                className="px-2 py-1 rounded bg-surface-2 border border-border text-text hover:bg-surface-hover font-medium transition-colors"
                                            >
                                                Kosongkan
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => editForm.setData('permissions', [...defaultAdminPermissions])}
                                                className="px-2 py-1 rounded bg-accent/10 border border-accent/30 text-accent-text hover:bg-accent/20 font-medium transition-colors"
                                            >
                                                Reset Default
                                            </button>
                                        </div>
                                    </div>

                                    {/* Permission Groups */}
                                    <div className="space-y-3">
                                        {Object.entries(permissionGroups).map(([groupKey, group]) => {
                                            const groupKeys = group.permissions.map((p) => p.key);
                                            const allSelected = groupKeys.every((k) => editForm.data.permissions.includes(k));
                                            const someSelected = groupKeys.some((k) => editForm.data.permissions.includes(k)) && !allSelected;

                                            return (
                                                <div key={groupKey} className="border border-border rounded-xl bg-surface-2/40 overflow-hidden">
                                                    <div className="px-4 py-2.5 bg-surface-2 border-b border-border flex items-center justify-between">
                                                        <div>
                                                            <span className="font-semibold text-xs text-text">{group.name}</span>
                                                            <p className="text-[11px] text-text-3">{group.description}</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleEditGroup(groupKeys)}
                                                            className="inline-flex items-center gap-1.5 text-xs text-text-2 hover:text-text font-medium cursor-pointer"
                                                        >
                                                            {allSelected ? (
                                                                <CheckSquare className="w-4 h-4 text-accent-text" />
                                                            ) : someSelected ? (
                                                                <div className="w-4 h-4 rounded border border-accent bg-accent/30 flex items-center justify-center text-[10px] text-accent-text font-bold">-</div>
                                                            ) : (
                                                                <Square className="w-4 h-4 text-text-3" />
                                                            )}
                                                            <span>Pilih Grup</span>
                                                        </button>
                                                    </div>
                                                    <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                                        {group.permissions.map((perm) => {
                                                            const isChecked = editForm.data.permissions.includes(perm.key);
                                                            return (
                                                                <label
                                                                    key={perm.key}
                                                                    className={`flex items-start gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-colors ${
                                                                        isChecked
                                                                            ? 'border-accent/40 bg-accent/10'
                                                                            : 'border-border/60 bg-surface hover:bg-surface-hover'
                                                                    }`}
                                                                >
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        onChange={() => toggleEditPermission(perm.key)}
                                                                        className="mt-0.5 rounded border-border text-accent focus:ring-accent shrink-0 cursor-pointer"
                                                                    />
                                                                    <div className="min-w-0">
                                                                        <div className="text-xs font-semibold text-text leading-tight">{perm.label}</div>
                                                                        <p className="text-[11px] text-text-3 mt-0.5 leading-snug">{perm.description}</p>
                                                                    </div>
                                                                </label>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Modal Actions */}
                            <div className="pt-4 border-t border-border flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setEditingUser(null)}
                                    className="px-4 py-2 rounded-lg border border-border text-sm font-semibold text-text-2 hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="px-5 py-2 rounded-lg bg-accent text-on-accent text-sm font-semibold hover:bg-accent/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {editForm.processing ? 'Menyimpan...' : 'Perbarui Akun'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: Detail Izin Pengguna */}
            {inspectingPermissionsUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0 bg-surface-2/50">
                            <div>
                                <h3 className="text-base font-bold text-text">Daftar Izin: {inspectingPermissionsUser.name}</h3>
                                <p className="text-xs text-text-3 mt-0.5">
                                    {inspectingPermissionsUser.permissions_count} izin aktif untuk peran {inspectingPermissionsUser.role_label}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectingPermissionsUser(null)}
                                className="p-1.5 text-text-2 hover:text-text hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {Object.entries(permissionGroups).map(([groupKey, group]) => {
                                const activeInGroup = group.permissions.filter((p) =>
                                    inspectingPermissionsUser.is_owner ||
                                    (Array.isArray(inspectingPermissionsUser.permissions) &&
                                        inspectingPermissionsUser.permissions.includes(p.key))
                                );

                                if (activeInGroup.length === 0) return null;

                                return (
                                    <div key={groupKey} className="border border-border rounded-xl p-3.5 bg-surface-2/30">
                                        <div className="font-semibold text-xs text-text mb-2 flex items-center justify-between">
                                            <span>{group.name}</span>
                                            <span className="text-[11px] font-mono font-medium text-accent-text">
                                                {activeInGroup.length} izin
                                            </span>
                                        </div>
                                        <div className="space-y-1.5">
                                            {activeInGroup.map((perm) => (
                                                <div key={perm.key} className="flex items-start gap-2 text-xs">
                                                    <Check className="w-3.5 h-3.5 text-accent-text shrink-0 mt-0.5" />
                                                    <span className="text-text-2">{perm.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="p-4 border-t border-border flex justify-end bg-surface-2/30">
                            <button
                                type="button"
                                onClick={() => setInspectingPermissionsUser(null)}
                                className="px-4 py-1.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold text-text hover:bg-surface-hover transition-colors"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Konfirmasi Hapus Anggota */}
            {deletingUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay backdrop-blur-xs">
                    <div className="bg-surface border border-border rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-danger/10 border border-danger/30 text-danger flex items-center justify-center shrink-0">
                                <AlertCircle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-text">Hapus Akun Pengguna</h3>
                                <p className="text-xs text-text-3">Tindakan ini permanen dan tidak dapat dibatalkan.</p>
                            </div>
                        </div>

                        <div className="p-3.5 rounded-lg bg-surface-2 border border-border text-xs space-y-1.5">
                            <div className="flex justify-between">
                                <span className="text-text-3">Nama:</span>
                                <span className="font-semibold text-text">{deletingUser.name}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-text-3">Email:</span>
                                <span className="font-semibold text-text">{deletingUser.email}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-text-3">Peran:</span>
                                <span className="font-semibold text-text uppercase">{deletingUser.role}</span>
                            </div>
                        </div>

                        <p className="text-xs text-text-2 leading-relaxed">
                            Apakah Anda yakin ingin menghapus akun ini dari sistem? Pengguna ini tidak akan dapat masuk lagi ke panel admin.
                        </p>

                        <div className="pt-2 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setDeletingUser(null)}
                                className="px-4 py-2 rounded-lg border border-border text-xs font-semibold text-text-2 hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                className="px-4 py-2 rounded-lg bg-danger text-on-danger text-xs font-semibold hover:bg-danger/90 transition-colors shadow-xs cursor-pointer"
                            >
                                Ya, Hapus Akun
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
