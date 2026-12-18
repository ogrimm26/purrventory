// app.json holds the config. The web build is served from /purrventory on GitHub Pages (experiments.baseUrl);
// the Claude preview and local review kits serve it from a folder's root instead, so they build with
// PURR_ROOT=1, which drops the base path (npm run build:preview).
module.exports = ({ config }) => {
  if (process.env.PURR_ROOT !== '1') return config;
  const { baseUrl, ...experiments } = config.experiments ?? {};
  return { ...config, experiments };
};
