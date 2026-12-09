# @peanutsquare/plugin-zernio

Zernio (https://zernio.com) social publishing for the CMS: channel catalog, OAuth connect URLs, account sync and scheduled posts, with Google Business Profile post fields (button, event, offer, location).

- Off by default. Turn on at `/admin/zernio`, add the API key there (stored in `smm_settings`, encrypted with `SMM_ENCRYPTION_KEY`). `ZERNIO_API_KEY` env still works as a fallback.
- Channels: `/admin/accounts`. OAuth returns to `<site>/admin/accounts/zernio/callback`.
- Calendar: `/admin/social-calendar` (draft → approval → scheduled in Zernio). Approval needs `social_approvals.update`.
