// Palette and type for the blog films: the night-sky world of the ai.ksopyla.com feature images.
// Gold is the accent (the threads, the spoken word); cream is for type; ink is the deep night blue.
import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const theme = {
  ink: '#0B0E1F',
  night: '#141A38',
  cream: '#F7EEDD',
  paper: '#FFF8EC',
  gold: '#FFC85A',
  amber: '#FF9E3D',
  teal: '#3FE0D0',
  blue: '#4D7BFF',
  magenta: '#E04DE0',
  dissonant: '#FF5A6E',
  fonts: {display: 'Outfit', body: 'Work Sans', serif: 'Cormorant Garamond'},
} as const;

let loaded = false;

export const loadFonts = () => {
  if (loaded) return;
  loaded = true;
  loadFont({family: theme.fonts.display, url: staticFile('fonts/Outfit-Bold.ttf'), weight: '700'});
  loadFont({family: theme.fonts.body, url: staticFile('fonts/WorkSans-Regular.ttf'), weight: '400'});
  loadFont({family: theme.fonts.serif, url: staticFile('fonts/CormorantGaramond.ttf'), weight: '300 700'});
};
