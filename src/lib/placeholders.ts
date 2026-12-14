import { ImageSourcePropType } from 'react-native';

export const PLACEHOLDER = false;

export type PlaceholderKey = 'biryani' | 'jacket' | 'water' | 'bread' | 'books';

export const placeholderImages: Record<PlaceholderKey, ImageSourcePropType> = {
  biryani: require('../../assets/stitch/veg-biryani.jpg'),
  jacket: require('../../assets/stitch/welcome-warm-jacket.jpg'),
  water: require('../../assets/placeholder/water.png'),
  bread: require('../../assets/stitch/welcome-fresh-bread.jpg'),
  books: require('../../assets/placeholder/books.png'),
};
