export const colors = {
  black: '#000000',
  white: '#FFFFFF',
  yellow: '#FFD600',
  mapBackground: '#FAFAF5',
  bodyMuted: '#444444',
  mapBlock: '#ECECE8',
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

export const offset = {
  button: 3,
} as const;

export const typography = {
  family: 'BricolageGrotesque_800ExtraBold',
  display: 42,
  title: 30,
  authTitle: 36,
  heading: 22,
  input: 20,
  body: 16,
  small: 13,
  tiny: 10,
  lineDisplay: 44,
  lineTitle: 34,
  lineAuthTitle: 38,
  lineHeading: 26,
  lineInput: 24,
  lineBody: 20,
  lineSmall: 16,
} as const;

export const sizes = {
  button: 56,
  input: 58,
  iconXs: 14,
  pinIcon: 12,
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
  pinChip: 28,
  mapBlockSmall: 86,
  mapBlockLarge: 108,
} as const;

export const layout = {
  full: '100%',
  otpBoxWidth: '14%',
  skeletonLongWidth: '75%',
  skeletonShortWidth: '45%',
  welcomeArtHeight: '47%',
  welcomePins: {
    food: { left: '11%', top: '19%' },
    water: { right: '16%', top: '27%' },
    people: { left: '16%', top: '51%' },
    clothes: { right: '30%', top: '48%' },
    hot: { left: '33%', top: '66%' },
    person: { left: '14%', top: '82%' },
    music: { right: '11%', top: '82%' },
    blockOne: { left: '8%', top: '21%' },
    blockTwo: { right: '10%', top: '62%' },
  },
} as const;

export const theme = {
  colors,
  spacing,
  radius,
  border,
  offset,
  typography,
  sizes,
  layout,
} as const;
