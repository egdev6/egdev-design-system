// Imported by individual stories only; other rules and other story content are still checked.
export const decorativeCoverWordA11y = {
  config: {
    rules: [
      {
        id: 'color-contrast',
        selector: ':not(.eg-article-feature__cover span[aria-hidden="true"].text-title-display.text-alpha-white-07)'
      }
    ]
  }
};

// Only launchers that expose a separate shortcut via aria-keyshortcuts need this Label in Name exception.
export const searchShortcutHintA11y = {
  config: {
    rules: [{ id: 'label-content-name-mismatch', selector: ':not(button.eg-search[aria-keyshortcuts])' }]
  }
};
