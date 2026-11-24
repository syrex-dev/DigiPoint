<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        // Enforce HTTPS behind Cloudflare Tunnel, Nginx reverse proxy, or production environment
        if (app()->isProduction() || str_contains((string) config('app.url'), 'https://') || request()->header('X-Forwarded-Proto') === 'https') {
            URL::forceScheme('https');
        }

        $this->configureAuthorization();
    }

    /**
     * Configure Dynamic RBAC Authorization Gates.
     */
    protected function configureAuthorization(): void
    {
        Gate::before(function ($user) {
            if (method_exists($user, 'isOwner') && $user->isOwner()) {
                return true;
            }
            return null;
        });

        foreach (\App\Enums\RbacPermission::cases() as $permission) {
            Gate::define($permission->value, function ($user) use ($permission) {
                return method_exists($user, 'hasPermission') && $user->hasPermission($permission);
            });
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
