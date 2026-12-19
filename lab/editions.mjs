// Only generated, loopback-only test editions. No default to a live project.
function fixture(f) {
  return { ...f, project: 'demo-' + f.name.toLowerCase(), origin: 'http://127.0.0.1:' + f.port };
}
export const fixtures = {
  synthetic: fixture({
    name: 'Lantern',
    port: 4214,
    dbPort: 8186,
    authPort: 9196,
    dir: '.scratch-qa/edition',
    theme: '#24514b',
    title: 'Winter Diamond',
    puzzle: 'Two Panels',
  }),
  cedar: fixture({
    name: 'Cedar',
    port: 4215,
    dbPort: 8187,
    authPort: 9197,
    dir: '.scratch-qa/cedar',
    theme: '#743847',
    title: 'Spring Diamond',
    puzzle: 'Twin Tiles',
  }),
};
