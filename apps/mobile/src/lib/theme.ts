import { useColorScheme } from 'react-native';

/**
 * Colour tokens from the Watchdog design system. Light is the yellow screen,
 * dark is the purple one. Keep names and values in step with the design system.
 */
export interface Theme {
  scheme: 'light' | 'dark';
  /** Screen background. */
  background: string;
  /** Card fill: a step lighter than `background`. Text on it uses the usual text colours. */
  card: string;
  cardBorder: string;
  /** Input fill. White in both themes; type on it uses `onSurface`. */
  surface: string;
  onSurface: string;
  /** Body text on `background`. */
  text: string;
  muted: string;
  /** Outlines of buttons, chips and inputs. */
  border: string;
  /** Quieter outline for cards and divider lines. */
  borderSubtle: string;
  /** Brand text and selected state. */
  primary: string;
  primaryText: string;
  /** Main button fill and its label. */
  action: string;
  onAction: string;
  /** Progress fill, and the empty track behind it. */
  accent: string;
  track: string;
  /** Hint text inside inputs, readable on `surface`. */
  placeholder: string;
  error: string;
  /** Goal met and the add chip (`success` in the design system). */
  info: string;
}

const light: Theme = {
  scheme: 'light',
  background: '#f4ca11',
  card: '#fdfdfd',
  cardBorder: '#fdfdfd',
  surface: '#fdfdfd',
  onSurface: '#4400ba',
  text: '#272727',
  muted: '#4a4a4a',
  border: '#4400ba',
  borderSubtle: '#a070ec',
  primary: '#4400ba',
  primaryText: '#fdfdfd',
  action: '#fdfdfd',
  onAction: '#4400ba',
  accent: '#8438ef',
  track: '#e4e0ee',
  placeholder: '#6a5a9e',
  error: '#a3201a',
  info: '#18622f',
};

const dark: Theme = {
  scheme: 'dark',
  background: '#4400ba',
  card: '#4a0ec2',
  cardBorder: '#a47af0',
  surface: '#fdfdfd',
  onSurface: '#4400ba',
  text: '#f4ca11',
  muted: '#d9ccff',
  border: '#f4ca11',
  borderSubtle: '#a47af0',
  primary: '#f4ca11',
  primaryText: '#4400ba',
  action: '#f4ca11',
  onAction: '#4400ba',
  accent: '#b98cff',
  track: '#6a3fd0',
  placeholder: '#6a5a9e',
  error: '#ffb4ab',
  info: '#7fd39b',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.2). Used on the filled button only. */
export const shadowSm = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.2,
  shadowRadius: 1,
  elevation: 1,
} as const;
