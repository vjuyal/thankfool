export const colors = {
  black: '#000000',
  white: '#FFFFFF',
  yellow: '#FFD600',
  softYellow: '#FFE56A',
  glass: 'rgba(255, 255, 255, 0.97)',
  fadeStrong: 'rgba(255, 255, 255, 0.82)',
  fadeSoft: 'rgba(255, 255, 255, 0.38)',
  onlineGreen: '#22C55E',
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
  hero: 48,
  title: 30,
  authTitle: 36,
  heading: 22,
  input: 20,
  body: 16,
  small: 13,
  tiny: 10,
  tab: 10.5,
  lineDisplay: 44,
  lineHero: 50,
  lineTitle: 34,
  lineAuthTitle: 38,
  lineHeading: 26,
  lineInput: 24,
  lineBody: 20,
  lineSmall: 16,
  lineTab: 13,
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
  welcomeThumbnail: 38,
  featuredImage: 220,
  rowThumbnail: 86,
  bottomBarFloating: 70,
  bottomBarClearance: 112,
  bottomBarBlur: 60,
  detailHero: 330,
  detailMap: 118,
  detailControl: 48,
  pinChip: 28,
  categoryChip: 40,
  mapBlockSmall: 86,
  mapBlockLarge: 108,
} as const;

export const layout = {
  full: '100%',
  otpBoxWidth: '14%',
  skeletonLongWidth: '75%',
  skeletonShortWidth: '45%',
  welcomeArtHeight: '52%',
  bottomBarMargin: 14,
  bottomBarSafeGap: 26,
  welcomePins: {
    biryani: { left: '5%', top: '18%' },
    jacket: { right: '6%', top: '12%' },
    water: { right: '5%', top: '38%' },
    fast: { left: '25%', top: '49%' },
    books: { left: '5%', top: '65%' },
    bread: { right: '5%', top: '77%' },
    walk: { left: '11%', top: '88%' },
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
