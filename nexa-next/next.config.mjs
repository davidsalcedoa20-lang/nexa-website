export default {
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
  ...(process.env.NEXA_STATIC === '1' ? { output: 'export' } : {
    // El servidor local de Next necesita resolver el índice de cada demo.
    trailingSlash: true,
    async rewrites() {
      return [{ source: '/demos/:slug/', destination: '/demos/:slug/index.html' }];
    },
  }),
};
