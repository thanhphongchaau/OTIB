---
name: otib-admin
description: Design, implement, or review the OTIB ecommerce admin. Use for admin navigation, responsive layouts, product and quote workflows, bilingual page editing, media, and brand settings.
---

# OTIB admin

Read the affected views in `public/admin/index.html`, their styles in `public/admin/admin.css`, and the corresponding behavior in `navigation.js`, `workspace.js`, or `pages.js`. Confirm the relevant API and catalog model before changing which actions the UI offers.

## Interface

- Organize the workspace around Tổng quan, Cửa hàng (Sản phẩm, Báo giá), Nội dung (Trang & nội dung, Thư viện), and Cài đặt (Thương hiệu). Keep visible section labels, a current-page indicator, and a breadcrumb. Add section names and natural Vietnamese synonyms to the admin search when adding a destination.
- Keep the sidebar persistent on desktop and collapsible on compact screens. Give mobile and desktop users the same actions. Preserve named controls, visible keyboard focus, 44 px targets, and labels for empty, loading, and error states. Test localized labels at compact widths.
- Keep common tasks within reach from Tổng quan. Let operators find a product by name, slug, designer, or SKU and filter by its real state. Use the existing draft and publish actions and keep storefront links distinct from editing controls.
- Preserve the VI/EN page hierarchy, original routes, and alternate-language links. Group shared menu, newsletter, and privacy settings separately from individual page content. Keep draft, published, and restored states distinguishable.
- Use the shared assets under `public/_brand/` for default OTIB branding. Keep uploaded logo and favicon overrides editable in Thương hiệu. Preserve editorial credit and proper names in the archive.
- Keep the existing Vercel API, authentication, and document version checks when working on the admin shell. Verify the flow from the admin form through saving and rendering, including mobile navigation, a page child route, a product draft, and a brand preview as applicable.

## References

[Vue Element Admin source at the reviewed revision](https://github.com/PanJiaChen/vue-element-admin/tree/6858a9ad67483025f6a9432a926beb9327037be3) documents the layout, responsive sidebar, and breadcrumb approach. Its [layout guide](https://panjiachen.github.io/vue-element-admin-site/guide/essentials/layout.html) explains how the content view changes inside a persistent shell. The [Shopify admin guide](https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview) informs the task grouping and search behavior. Implement these patterns with the existing OTIB browser modules.
