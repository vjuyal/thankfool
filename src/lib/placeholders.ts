import { ImageSourcePropType } from 'react-native';

// One switch for replacing every illustrated stand-in with real post photos later.
export const PLACEHOLDER = true;

export type PlaceholderKey = 'biryani' | 'jacket' | 'water' | 'bread' | 'books';

export const placeholderImages: Record<PlaceholderKey, ImageSourcePropType> = {
  biryani: require('../../assets/placeholder/biryani.png'),
  jacket: require('../../assets/placeholder/jacket.png'),
  water: require('../../assets/placeholder/water.png'),
  bread: require('../../assets/placeholder/bread.png'),
  books: require('../../assets/placeholder/books.png'),
};
