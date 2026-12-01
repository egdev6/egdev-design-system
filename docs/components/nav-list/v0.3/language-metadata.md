# NavList — native language metadata

[#391 / LanguageSwitcher v0.1](../../language-switcher/v0.1/spec.md#3-public-api) adds two optional native anchor fields to `NavListLink`: `lang` describes the visible label's language and `hrefLang` describes the resource at `href`. They apply to standalone links and links in static or collapsible groups. Each is forwarded only when supplied; neither infers the other or changes the navigation landmark's own language.

This is independent of the `aria-current="page"` marker and does not change row appearance, native navigation, original entry/click event delivery, or Radix disclosure. See **LocalizedDestinations** in the NavList stories. Use a separate [LanguageSwitcher](../../language-switcher/v0.1/spec.md) for a named pair of locale links.
