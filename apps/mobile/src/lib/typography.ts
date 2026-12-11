import type { TextStyle } from 'react-native';

/**
 * The text styles for body content. A group of text (a card, a section, an empty state) uses at most
 * three: a header, units and label. Color is set at the call site; size and weight never are.
 * Screen titles (28/700) and the stepper amount (36/400) are page-level and sit outside these.
 */
export const textHeader: TextStyle = { fontSize: 16, fontWeight: '600' };
export const textUnits: TextStyle = { fontSize: 16 };
export const textLabel: TextStyle = { fontSize: 14, fontWeight: '600' };
