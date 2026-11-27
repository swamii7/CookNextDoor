/**
 * Cook Next Door brand palette — synced with the web app (artifacts/cooknextdoor/src/index.css).
 * Deep Olive headings, Warm Ivory background, Clay Orange CTAs, Dark Cocoa text,
 * Soft Pistachio secondary surfaces / Community Shelf, Golden Sand accents.
 */

const colors = {
  light: {
    // Legacy aliases
    text: '#2B211C',
    tint: '#B4532A',

    // Core surfaces
    background: '#FAF6EC', // warm ivory
    foreground: '#2B211C', // dark cocoa

    // Titles / headings
    heading: '#4A5427', // deep olive

    // Cards / elevated surfaces
    card: '#FFFDF8',
    cardForeground: '#2B211C',

    // Primary action color (clay orange)
    primary: '#B4532A',
    primaryForeground: '#FFFDF8',

    // Secondary (soft pistachio)
    secondary: '#E3EBCF',
    secondaryForeground: '#3A421E',

    // Muted
    muted: '#F2EDDF',
    mutedForeground: '#6E6157',

    // Accent (golden sand — small decorations, stars)
    accent: '#D9B26A',
    accentForeground: '#2B211C',

    // Community Shelf surfaces
    shelf: '#E3EBCF',
    shelfForeground: '#4A5427',

    // Semantic success (free badges, verified)
    success: '#4F6B3A',

    // Destructive (semantic, unchanged)
    destructive: '#C0392B',
    destructiveForeground: '#FFFFFF',

    // Borders / inputs
    border: '#E6DEC9',
    input: '#E6DEC9',
  },

  radius: 14,
};

export default colors;
