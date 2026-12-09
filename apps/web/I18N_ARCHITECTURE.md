# PeanutSquare i18n Architecture & Structure

This document outlines the directory structure, routing hierarchy, and request lifecycle for the server-side routing-based internationalization (`i18n`) setup on the PeanutSquare website.

---

## 📁 i18n Directory Structure

Below is the directory tree of the key files and folders that power the translation system:

```txt
apps/web/
├── i18n/
│   ├── routing.ts          # Defines supported languages (en, fr, es, de) and default route rules
│   └── request.ts          # Server-side hook that dynamically imports JSON translation dictionaries
├── messages/               # Stores the static key-value translation dictionaries
│   ├── en.json             # English (Base locale)
│   ├── de.json             # German
│   ├── es.json             # Spanish
│   └── fr.json             # French
├── app/
│   ├── layout.tsx          # Root fallback layout (outside locale folder, renders children)
│   ├── [locale]/           # Match-all locale folder segment (e.g., /en, /fr, /es, /de)
│   │   ├── layout.tsx      # Renders <html>, <body>, and wraps the app in NextIntlClientProvider
│   │   └── (site)/
│   │       └── (marketing)/
│   │           ├── odoo-services/
│   │           ├── odoo-support/
│   │           └── ... (other localized pages)
└── middleware.ts           # Handles language routing and redirects (e.g. / -> /en)
```

---

## 🔄 Request & Translation Lifecycle

Here is the step-by-step flow when a user requests a translated page (e.g., `https://peanutsquare.com/de/odoo-support`):

```mermaid
graph TD
    A[User Request: /de/odoo-support] --> B[middleware.ts checks path matcher]
    B --> C{Is path localized /de?}
    C -->|Yes| D[Route request to app/[locale]/(site)/(marketing)/odoo-support]
    C -->|No| E[Redirect to default locale /en/odoo-support]
    D --> F[app/[locale]/layout.tsx resolves locale parameter]
    F --> G[i18n/request.ts dynamically imports messages/de.json]
    G --> H[LocaleLayout wraps children with NextIntlClientProvider]
    H --> I[Page.tsx loads translation keys using useTranslations]
    I --> J[Server generates metadata using generateMetadata + getTranslations]
    J --> K[Fully localized HTML returned to User]
```

---

## ⚙️ Core Files Explained

### 1. `middleware.ts`
* **Path**: `apps/web/middleware.ts`
* **Purpose**: Inspects incoming HTTP requests. If a request lacks a language prefix (like `/contact`), the middleware automatically detects the browser preference or redirects to the default locale (e.g. `/en/contact`).

### 2. `apps/web/i18n/routing.ts`
* **Purpose**: Configures global routing parameters for `next-intl`.
* **locales**: `['en', 'fr', 'es', 'de']` — list of all languages supported by the website.
* **localePrefix**: `always` — enforces directory-style prefixes in all URLs.

### 3. `apps/web/i18n/request.ts`
* **Purpose**: Next-intl uses this to load translation bundles. It dynamically loads the correct JSON dictionary file (`../messages/${locale}.json`) on the server side depending on the request's locale.

### 4. `apps/web/app/[locale]/layout.tsx`
* **Purpose**: The locale-specific layout that defines the `<html>` and `<body>` tags. It imports the server messages and passes them to `NextIntlClientProvider` to make translation hooks available in client components.
