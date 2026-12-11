// Clerk components in the app's dark theme. Clerk paints its own DOM, so
// CSS variables from tokens.css do not reach it: these values mirror
// web/src/styles/tokens.css (same convention as MapView's colours).

export const clerkAppearance = {
  variables: {
    colorPrimary: '#7fc689', // --gh-accent
    colorPrimaryForeground: '#0d2e1c', // --gh-accent-ink
    colorBackground: '#141a16', // --gh-surface
    colorForeground: '#e6f0e8', // --gh-text
    colorMutedForeground: '#a8b8ad', // --gh-text-2
    colorInput: '#0f1411', // --gh-bg-2
    colorInputForeground: '#e6f0e8', // --gh-text
    colorBorder: '#273329', // --gh-line-2
    colorDanger: '#f0735a', // --gh-risk
    colorNeutral: '#e6f0e8',
    fontFamily: "'Instrument Sans', system-ui, sans-serif", // --gh-font-body
    borderRadius: '7px', // --gh-r-control
  },
};
