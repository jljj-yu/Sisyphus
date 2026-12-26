// UI pigments follow the oil paintings and each scene's sky, rock and foliage.
// The translucent upgrade sheet adds its own contrast adjustment in folio-finish.css.
const palette = (id, family, motif, colors) => Object.freeze({ id, family, motif, ...colors });

const THEMES = Object.freeze({
  // The first two oil paintings pair a warm ochre trail with slate-blue distance.
  hill: palette('hill', 'stone', 'ochre', {
    surface: '#ead8b9', raised: '#f6e8cf', ink: '#354454', muted: '#655c4e',
    accent: '#805028', onAccent: '#fff1db', edge: '#b3976e', chrome: '#364553', chromeInk: '#f5e7cd',
  }),
  taishan: palette('taishan', 'woodland', 'pine', {
    surface: '#e2ddc8', raised: '#f0ead7', ink: '#334740', muted: '#5b6253',
    accent: '#486456', onAccent: '#f8efda', edge: '#a9ad92', chrome: '#30443e', chromeInk: '#f0ead7',
  }),
  huangshan: palette('huangshan', 'woodland', 'mist', {
    surface: '#dbe0cd', raised: '#eaf0df', ink: '#2d4845', muted: '#50625a',
    accent: '#3d6256', onAccent: '#f2eedb', edge: '#a5b59a', chrome: '#203c41', chromeInk: '#eaf0df',
  }),
  huashan: palette('huashan', 'stone', 'granite', {
    surface: '#d7ded6', raised: '#e8ece2', ink: '#263d43', muted: '#4f625f',
    accent: '#425e62', onAccent: '#f5ead5', edge: '#96a39a', chrome: '#172f38', chromeInk: '#e8ece2',
  }),
  emei: palette('emei', 'woodland', 'bamboo', {
    surface: '#dce1c8', raised: '#edf0d9', ink: '#29483a', muted: '#55624a',
    accent: '#49643b', onAccent: '#faf0d0', edge: '#9ca98b', chrome: '#17332f', chromeInk: '#edf0d9',
  }),
  fuji: palette('fuji', 'snow', 'dawn', {
    surface: '#e7dcd2', raised: '#f4eae0', ink: '#35474b', muted: '#665b59',
    accent: '#845b54', onAccent: '#fff1e0', edge: '#c5a995', chrome: '#243e4b', chromeInk: '#f4eae0',
  }),
  alpine: palette('alpine', 'snow', 'glacier', {
    surface: '#d8e4dc', raised: '#eaf1e8', ink: '#29454e', muted: '#4d635d',
    accent: '#3e666c', onAccent: '#f2f2db', edge: '#a7bfb3', chrome: '#183642', chromeInk: '#eaf1e8',
  }),
  puncak: palette('puncak', 'woodland', 'rainforest', {
    surface: '#d5e1c9', raised: '#e7efd9', ink: '#264d40', muted: '#4f624d',
    accent: '#426d51', onAccent: '#f5f0d5', edge: '#99b397', chrome: '#153a3c', chromeInk: '#e7efd9',
  }),
  snow: palette('snow', 'snow', 'frost', {
    surface: '#d9e7e7', raised: '#edf4ed', ink: '#2b4a5b', muted: '#4f6570',
    accent: '#416c80', onAccent: '#f5f4de', edge: '#a3c3cb', chrome: '#284451', chromeInk: '#edf4ed',
  }),
  savanna: palette('savanna', 'desert', 'grassland', {
    surface: '#e9d4ae', raised: '#f4e5c8', ink: '#454337', muted: '#695b43',
    accent: '#796032', onAccent: '#fff2d3', edge: '#c5a26b', chrome: '#343e3c', chromeInk: '#f4e5c8',
  }),
  denali: palette('denali', 'snow', 'blue-ice', {
    surface: '#d2e2e5', raised: '#e6f0f0', ink: '#294653', muted: '#4e626d',
    accent: '#456a82', onAccent: '#f5f4e6', edge: '#9dbcc6', chrome: '#173646', chromeInk: '#e6f0f0',
  }),
  aconcagua: palette('aconcagua', 'desert', 'sandstone', {
    surface: '#e5d6bd', raised: '#f3e8d2', ink: '#45433f', muted: '#685c50',
    accent: '#7d5e47', onAccent: '#fff1db', edge: '#bca283', chrome: '#2d3c43', chromeInk: '#f3e8d2',
  }),
  everest: palette('everest', 'snow', 'summit', {
    surface: '#dde2d7', raised: '#edf0e5', ink: '#2d4651', muted: '#586459',
    accent: '#4c6267', onAccent: '#f8f3d9', edge: '#a8b6af', chrome: '#1c3545', chromeInk: '#edf0e5',
  }),
  mars: palette('mars', 'desert', 'red-dust', {
    surface: '#e7c3ab', raised: '#f4dbc2', ink: '#583f39', muted: '#6d4b43',
    accent: '#944d3c', onAccent: '#fff0d8', edge: '#bb8666', chrome: '#503a3d', chromeInk: '#f4dbc2',
  }),
  asteroid: palette('asteroid', 'stone', 'meteorite', {
    surface: '#d9d3ce', raised: '#ebe5dc', ink: '#3b4051', muted: '#5b5459',
    accent: '#625976', onAccent: '#f8eddb', edge: '#aaa09b', chrome: '#393f50', chromeInk: '#ebe5dc',
  }),
  city: palette('city', 'metal', 'steel', {
    surface: '#d4dee5', raised: '#e6edf1', ink: '#2e4155', muted: '#516375',
    accent: '#3b5f7b', onAccent: '#f7eedc', edge: '#9daebd', chrome: '#1b293e', chromeInk: '#e6edf1',
  }),
  babel: palette('babel', 'stone', 'limestone', {
    surface: '#e0d1b9', raised: '#f0e4ce', ink: '#47423e', muted: '#605349',
    accent: '#785d47', onAccent: '#fff0d9', edge: '#b39b78', chrome: '#393944', chromeInk: '#f0e4ce',
  }),
  library: palette('library', 'archive', 'paper', {
    surface: '#e9d9b7', raised: '#f6ebd0', ink: '#494335', muted: '#685d48',
    accent: '#78603a', onAccent: '#fff2d4', edge: '#c2ae80', chrome: '#433e37', chromeInk: '#f6ebd0',
  }),
  'endless-library': palette('endless-library', 'archive', 'leather', {
    surface: '#dfd2b3', raised: '#eee5cd', ink: '#424638', muted: '#555941',
    accent: '#59613f', onAccent: '#fbefd0', edge: '#aeaa84', chrome: '#3d443a', chromeInk: '#eee5cd',
  }),
  'memory-archive': palette('memory-archive', 'archive', 'jade', {
    surface: '#d3e1d0', raised: '#e7efde', ink: '#2f4c47', muted: '#506651',
    accent: '#3d6860', onAccent: '#f4f0d7', edge: '#94b7a0', chrome: '#19353e', chromeInk: '#e7efde',
  }),
  // Cosmic scenes use nocturnal pigment, while retaining readable solid layers.
  cosmos: palette('cosmos', 'celestial', 'starlight', {
    surface: '#292c49', raised: '#363953', ink: '#eee8dd', muted: '#c4bfd2',
    accent: '#b8a6ca', onAccent: '#272b43', edge: '#656182', chrome: '#121a32', chromeInk: '#eee8dd',
  }),
  'universe-spine': palette('universe-spine', 'celestial', 'nebula', {
    surface: '#302a49', raised: '#3d3656', ink: '#f0e8e5', muted: '#cec0d7',
    accent: '#c6afd1', onAccent: '#302a49', edge: '#716082', chrome: '#161e36', chromeInk: '#f0e8e5',
  }),
});

/** Deterministic, immutable UI palette. Unknown or missing scenes use the first hill. */
export function getSceneTheme(theme = 'hill') {
  return Object.hasOwn(THEMES, theme) ? THEMES[theme] : THEMES.hill;
}
