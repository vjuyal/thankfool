export const colors = {
  black: '#000000',
  white: '#FFFFFF',
  yellow: '#FFD600',
  muted: '#6B6B6B',
  subtle: '#F1F1F1',
  skeleton: '#E4E4E4',
  transparent: 'transparent',
} as const;

export const spacing = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  huge: 72,
} as const;

export const radius = {
  none: 0,
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const border = {
  width: 2,
} as const;

export const typography = {
  family: 'BricolageGrotesque_800ExtraBold',
  display: 42,
  title: 30,
  heading: 22,
  body: 16,
  small: 13,
  tiny: 10,
  lineDisplay: 44,
  lineTitle: 34,
  lineHeading: 26,
  lineBody: 20,
  lineSmall: 16,
} as const;

export const sizes = {
  button: 56,
  input: 58,
  iconXs: 14,
  iconSm: 18,
  iconMd: 22,
  iconLg: 32,
  iconHero: 52,
  stateIcon: 72,
  avatarSm: 34,
  avatarMd: 48,
  cardIcon: 50,
  bottomBar: 70,
  tabIcon: 20,
  mapToggle: 50,
  otpBox: 54,
  heroArt: 260,
} as const;

export const theme = { colors, spacing, radius, border, typography, sizes } as const;
