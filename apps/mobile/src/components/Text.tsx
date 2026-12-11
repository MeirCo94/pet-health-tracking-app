import { Text as RNText, TextInput as RNTextInput, StyleSheet, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

/**
 * Inter, loaded in the root layout. Custom fonts on native have one family name per weight,
 * so these wrappers turn `fontWeight` into the matching Inter family.
 */
function interFamily(style: TextProps['style']): TextStyle {
  const weight = String(StyleSheet.flatten(style)?.fontWeight ?? '400');
  const heavy = weight === 'bold' || Number(weight) >= 700;
  const medium = Number(weight) >= 500 && !heavy;
  const fontFamily = heavy ? 'Inter_700Bold' : medium ? 'Inter_600SemiBold' : 'Inter_400Regular';
  // The family carries the weight; a leftover fontWeight would make Android fake a bolder face.
  return { fontFamily, fontWeight: 'normal' };
}

export function Text({ style, ...props }: TextProps) {
  return <RNText {...props} style={[style, interFamily(style)]} />;
}

export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[style, interFamily(style)]} />;
}
