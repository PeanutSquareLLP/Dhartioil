# PeanutSquare i18n Translation Guide

Use this guide whenever you add new pages to the website. It contains step-by-step instructions for developers, and a pre-made prompt you can copy-paste for AI agents.

---

## 🛠️ Step-by-Step Guide for Developers

### Step 1: Create the Page Directory
All new user-facing pages must reside inside the `[locale]` route segment.
* **Example path**: `apps/web/app/[locale]/(site)/(marketing)/new-page/page.tsx`

### Step 2: Implement Component & Metadata Hooks
Do **not** write hardcoded texts in the JSX. Instead, load them through `next-intl`.

```tsx
import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

type PageProps = {
  params: Promise<{ locale: string }>;
};

// 1. Dynamic Server-Side Metadata translation
export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: "NewPageNamespace" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
  };
}

// 2. Component Layout translation
export default function NewPage() {
  const t = useTranslations("NewPageNamespace");

  return (
    <div className="container">
      <h1>{t("heroTitle")}</h1>
      <p>{t("heroLead")}</p>
      
      <Link href="/contact" className="tf-btn">
        {t("connect")}
      </Link>
    </div>
  );
}
```

### Step 3: Add Keys to Translation Files
Append the translation key blocks to **all four** dictionaries located in `apps/web/messages/`:
* `en.json` (English)
* `de.json` (German)
* `es.json` (Spanish)
* `fr.json` (French)

#### ⚠️ Critical Rule:
* **No Periods (`.`) in Key Names**: Key names must be flat (e.g. `"heroTitle"`, not `"hero.title"`), as `next-intl` uses periods to denote nesting and will crash during parsing.

---

## 🤖 Instructions for AI Coding Agents

If you are using an AI coding assistant (like Antigravity or Gemini) to create or translate a page, you can copy and paste the instructions below.

### Copy-Paste Prompt for AI:
```text
I am adding a new page to the PeanutSquare site. Please help me implement it following the next-intl server-side i18n structure:

1. Create/update the page component file inside the `app/[locale]/` directory.
2. Replace all hardcoded copy in the JSX with `useTranslations("NewPageNamespace")` translator hook functions (e.g. `t("key")`).
3. Set up dynamic layout metadata using async `generateMetadata` returning `title` and `description` loaded via `getTranslations` from `"next-intl/server"`.
4. Append the translated key namespaces to all four message dictionary files:
   - `apps/web/messages/en.json` (English base copy)
   - `apps/web/messages/de.json` (German translation)
   - `apps/web/messages/es.json` (Spanish translation)
   - `apps/web/messages/fr.json` (French translation)
5. CRITICAL: Make sure NO namespace keys contain a period "." character (e.g. use "heroTitle" instead of "hero.title") to avoid next-intl runtime parsing errors.
6. Verify your JSON syntax is valid and run a sanity build check afterwards.
```
