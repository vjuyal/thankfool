import { Text, TextProps } from 'react-native';

import { colors, typography } from '@/src/theme';

type AppTextProps = TextProps & {
  tone?: 'default' | 'muted' | 'inverse' | 'yellow';
  size?:
    | 'hero'
    | 'display'
    | 'authTitle'
    | 'title'
    | 'heading'
    | 'input'
    | 'body'
    | 'small'
    | 'tiny'
    | 'tab';
};

const sizes = {
  hero: [typography.hero, typography.lineHero],
  display: [typography.display, typography.lineDisplay],
  authTitle: [typography.authTitle, typography.lineAuthTitle],
  title: [typography.title, typography.lineTitle],
  heading: [typography.heading, typography.lineHeading],
  input: [typography.input, typography.lineInput],
  body: [typography.body, typography.lineBody],
  small: [typography.small, typography.lineSmall],
  tiny: [typography.tiny, typography.lineSmall],
  tab: [typography.tab, typography.lineTab],
} as const;

const tones = {
  default: colors.black,
  muted: colors.muted,
  inverse: colors.white,
  yellow: colors.yellow,
} as const;

export function AppText({
  tone = 'default',
  size = 'body',
  style,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[
        {
          color: tones[tone],
          fontFamily: typography.family,
          fontSize: sizes[size][0],
          lineHeight: sizes[size][1],
        },
        style,
      ]}
    />
  );
}
