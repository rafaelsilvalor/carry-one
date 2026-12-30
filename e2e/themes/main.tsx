import { App } from '../../src/ui/App';
import { mount } from '../../src/ui/mount';
import { themeFiles } from '../../src/ui/theme/themeFiles';
import { banded, paper } from '../../tests/themes';

// The whole game with a light theme and one with bands, which the build does not have, only in `npm run dev`.
mount(<App />, { ...themeFiles, 'themes/paper.json': paper, 'themes/banded.json': banded });
