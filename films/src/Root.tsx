import {Composition, Still} from 'remotion';
import {Cover as Cover01, Film as Film01} from './films/01-glue-engineers/Film';
import {script as script01} from './films/01-glue-engineers/script';
import {filmMetadata} from './kit/film';
import {FORMATS, FPS, type FormatId} from './kit/formats';
import {loadFonts} from './kit/theme';

loadFonts();

const films = [{slug: 'glue-engineers', script: script01, component: Film01, cover: Cover01}];

export const Root = () => (
  <>
    {films.flatMap(({slug, cover}) =>
      (Object.keys(FORMATS) as FormatId[]).map((format) => (
        <Still key={`${slug}-cover-${format}`} id={`${slug}-cover-${format}`} component={cover} width={FORMATS[format].width} height={FORMATS[format].height} defaultProps={{format}} />
      )),
    )}
    {films.flatMap(({slug, script, component}) =>
      (Object.keys(FORMATS) as FormatId[]).map((format) => (
        <Composition
          key={`${slug}-${format}`}
          id={`${slug}-${format}`}
          component={component}
          durationInFrames={FPS}
          fps={FPS}
          width={FORMATS[format].width}
          height={FORMATS[format].height}
          defaultProps={{format, mix: null}}
          calculateMetadata={filmMetadata(script)}
        />
      )),
    )}
  </>
);
