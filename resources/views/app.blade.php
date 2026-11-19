@php
    $appSetting = \App\Models\Setting::current();
    $accentPreset = in_array($appSetting->accent_preset, ['emerald', 'teal', 'blue', 'mono']) ? $appSetting->accent_preset : 'emerald';
@endphp
<!DOCTYPE html>
<html lang="id" data-accent="{{ $accentPreset }}" class="{{ request()->cookie('appearance') === 'dark' ? 'dark' : '' }}" style="{{ request()->cookie('appearance') === 'dark' ? 'color-scheme: dark;' : '' }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <title inertia>{{ $appSetting->store_name ?: config('app.name', 'StreamPoint') }}</title>

        <!-- PWA Primary Meta Tags -->
        <meta name="theme-color" content="{{ $accentPreset === 'mono' ? '#18181B' : ($accentPreset === 'emerald' ? '#10B981' : ($accentPreset === 'blue' ? '#3B82F6' : '#14B8A6')) }}">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
        <meta name="apple-mobile-web-app-title" content="{{ request()->is('admin*') ? ($appSetting->store_name ? $appSetting->store_name . ' Admin' : 'Admin Panel') : ($appSetting->store_name ?: config('app.name', 'StreamPoint')) }}">
        <meta name="application-name" content="{{ request()->is('admin*') ? ($appSetting->store_name ? $appSetting->store_name . ' Admin' : 'Admin Panel') : ($appSetting->store_name ?: config('app.name', 'StreamPoint')) }}">

        <!-- Dynamic Manifest Link (Role-aware: Admin vs Public) -->
        <link id="manifest-link" rel="manifest" href="{{ request()->is('admin*') ? '/manifest.webmanifest?role=admin' : '/manifest.webmanifest' }}">
        <link rel="apple-touch-icon" sizes="192x192" href="{{ request()->is('admin*') ? '/pwa-admin-192.png' : '/pwa-192.png' }}">
        <link rel="apple-touch-icon" sizes="512x512" href="{{ request()->is('admin*') ? '/pwa-admin-512.png' : '/pwa-512.png' }}">

        <script>
            window.__initialStoreName = @json($appSetting->store_name ?: config('app.name', 'StreamPoint'));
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
                    if (isDark) {
                        document.documentElement.classList.add('dark');
                        document.documentElement.style.colorScheme = 'dark';
                    } else {
                        document.documentElement.classList.remove('dark');
                        document.documentElement.style.colorScheme = 'light';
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
            <link rel="icon" href="{{ $appSetting->store_favicon_path }}">
            <link rel="shortcut icon" href="{{ $appSetting->store_favicon_path }}">
            <link rel="apple-touch-icon" href="{{ $appSetting->store_favicon_path }}">
        @else
            <link rel="icon" href="/favicon.svg?v=sp3" type="image/svg+xml">
            <link rel="icon" href="/brand/logo-icon-light.svg?v=sp3" type="image/svg+xml" media="(prefers-color-scheme: light)">
            <link rel="icon" href="/brand/logo-icon-dark.svg?v=sp3" type="image/svg+xml" media="(prefers-color-scheme: dark)">
            <link rel="icon" href="/favicon.ico?v=sp3" sizes="any">
            <link rel="shortcut icon" href="/favicon.ico?v=sp3">
            <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=sp3">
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
                    navigator.serviceWorker.register('/sw.js').catch(function(err) {
                        console.warn('[PWA] Service Worker registration failed', err);
                    });
                });
            }
        </script>
    </body>
</html>
