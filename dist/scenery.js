// The main view, drawer, desktop companion and postcards all use this catalogue.
const paintings = {
  hill:'valley-v1', taishan:'taishan-v1', huangshan:'huangshan-v2',
  fuji:'fuji-v2', mars:'mars-v2', cosmos:'cosmos-v2',
  'huashan':'huashan-v3',
  'emei':'emei-v3',
  'alpine':'alpine-v3',
  'puncak':'puncak-v3',
  'snow':'snow-v3',
  'savanna':'savanna-v3',
  'denali':'denali-v3',
  'aconcagua':'aconcagua-v3',
  'everest':'everest-v3',
  'asteroid':'asteroid-v3',
  'city':'city-v3',
  'babel':'babel-v3',
  'library':'library-v3',
  'endless-library':'endless-library-v3',
  'memory-archive':'memory-archive-v3',
  'universe-spine':'universe-spine-v3',
};
export function sceneArtwork(theme){
  return Object.hasOwn(paintings,theme)?'art/oil-'+paintings[theme]+'.png':'scene.svg';
}
