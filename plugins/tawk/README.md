# @peanutsquare/plugin-tawk

Tawk.to live chat for the public site. The property ID and widget ID are saved from the admin
(Plugins → Tawk.to live chat), so no IDs live in code or env files.

## Where to find the IDs

Tawk.to dashboard → Administration → Channels → Chat Widget. The Direct Chat Link looks like
`https://tawk.to/chat/<propertyId>/<widgetId>`. Paste that link into the Property ID field and
both IDs are filled in for you.

## Usage

```tsx
import { parseTawkSettings } from "@peanutsquare/plugin-tawk";
import { TawkChat } from "@peanutsquare/plugin-tawk/client";

<TawkChat settings={parseTawkSettings(saved)} />;
```

`TawkChat` renders nothing until the plugin is enabled and both IDs are valid.
Off by default. Uses `@tawk.to/tawk-messenger-react`.
