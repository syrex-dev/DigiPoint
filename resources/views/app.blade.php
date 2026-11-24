@php
    $appSetting = \App\Models\Setting::current();
    $accentPreset = in_array($appSetting->accent_preset, ['emerald', 'teal', 'blue', 'mono']) ? $appSetting->accent_preset : 'emerald';
    $assetVersion = substr(md5(($appSetting->updated_at?->toIso8601String() ?? '') . ($appSetting->store_favicon_path ?? '') . 'dp1'), 0, 8);
    $cookieAppearance = request()->cookie('appearance');
    $isDarkSSR = $cookieAppearance === 'dark' || request()->is('admin*');
    $themeColorSSR = $isDarkSSR ? '#09090B' : '#FAFAFA';
    $appleStatusSSR = $isDarkSSR ? 'black-translucent' : 'default';
@endphp
<!DOCTYPE html>
<html lang="id" data-accent="{{ $accentPreset }}" class="{{ $isDarkSSR ? 'dark' : '' }}" style="{{ $isDarkSSR ? 'color-scheme: dark;' : 'color-scheme: light;' }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <title inertia>{{ $appSetting->store_name ?: config('app.name', 'DigiPoint') }}</title>

        <!-- Primary Theme Color (Synchronized strictly with in-app appearance) -->
        <meta name="theme-color" id="app-theme-color" content="{{ $themeColorSSR }}">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" id="app-apple-status-bar" content="{{ $appleStatusSSR }}">
        <meta name="apple-mobile-web-app-title" content="{{ request()->is('admin*') ? ($appSetting->store_name ? $appSetting->store_name . ' Admin' : 'Admin Panel') : ($appSetting->store_name ?: config('app.name', 'DigiPoint')) }}">
        <meta name="application-name" content="{{ request()->is('admin*') ? ($appSetting->store_name ? $appSetting->store_name . ' Admin' : 'Admin Panel') : ($appSetting->store_name ?: config('app.name', 'DigiPoint')) }}">

        <!-- Dynamic Manifest Link (Role-aware: Admin vs Public) -->
        <link id="manifest-link" rel="manifest" href="{{ request()->is('admin*') ? '/manifest.webmanifest?role=admin&v='.$assetVersion : '/manifest.webmanifest?v='.$assetVersion }}">
        <link rel="apple-touch-icon" sizes="192x192" href="{{ request()->is('admin*') ? '/pwa-admin-192.png?v='.$assetVersion : '/pwa-192.png?v='.$assetVersion }}">
        <link rel="apple-touch-icon" sizes="512x512" href="{{ request()->is('admin*') ? '/pwa-admin-512.png?v='.$assetVersion : '/pwa-512.png?v='.$assetVersion }}">

        <script>
            window.__initialStoreName = @json($appSetting->store_name ?: config('app.name', 'DigiPoint'));
        </script>

        <script>
            (function() {
                try {
                    function getCookie(name) {
                        var match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
                        return match ? decodeURIComponent(match[2]) : null;
                    }
                    var stored = localStorage.getItem('appearance') || getCookie('appearance') || 'system';
                    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    var isDark = stored === 'dark' || (stored === 'system' && prefersDark);
                    var themeColor = isDark ? '#09090B' : '#FAFAFA';
                    if (isDark) {
                        document.documentElement.classList.add('dark');
                        document.documentElement.style.colorScheme = 'dark';
                    } else {
                        document.documentElement.classList.remove('dark');
                        document.documentElement.style.colorScheme = 'light';
                    }
                    var themeMetas = document.querySelectorAll('meta[name="theme-color"]');
                    if (themeMetas.length === 0) {
                        var meta = document.createElement('meta');
                        meta.name = 'theme-color';
                        meta.id = 'app-theme-color';
                        meta.content = themeColor;
                        document.head.appendChild(meta);
                    } else {
                        themeMetas.forEach(function(m) {
                            m.removeAttribute('media');
                            m.setAttribute('content', themeColor);
                        });
                    }

                    var appleMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
                    if (appleMeta) {
                        appleMeta.setAttribute('content', isDark ? 'black-translucent' : 'default');
                    }
                } catch (e) {}
            })();
        </script>

        <style>
            html, body {
                background-color: var(--bg);
                color: var(--text);
            }
        </style>

        @if (!empty($appSetting->store_favicon_path))
            <link rel="icon" href="{{ $appSetting->store_favicon_path }}?v={{ $assetVersion }}">
            <link rel="shortcut icon" href="{{ $appSetting->store_favicon_path }}?v={{ $assetVersion }}">
            <link rel="apple-touch-icon" href="{{ $appSetting->store_favicon_path }}?v={{ $assetVersion }}">
        @else
            <link rel="icon" href="/pwa-192.png?v={{ $assetVersion }}" sizes="192x192" type="image/png">
            <link rel="icon" href="/favicon.svg?v={{ $assetVersion }}" type="image/svg+xml">
            <link rel="apple-touch-icon" href="/apple-touch-icon.png?v={{ $assetVersion }}">
        @endif

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="bg-bg text-text font-sans antialiased selection:bg-accent selection:text-on-accent min-h-screen">
        @inertia
        <script>
            if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                    navigator.serviceWorker.register('/sw.js').then(function(reg) {
                        reg.update();
                    }).catch(function(err) {
                        console.warn('[PWA] Service Worker registration failed', err);
                    });
                });
                var refreshing = false;
                navigator.serviceWorker.addEventListener('controllerchange', function() {
                    if (!refreshing) {
                        refreshing = true;
                        window.location.reload();
                    }
                });
            }
        </script>
    </body>
</html>
