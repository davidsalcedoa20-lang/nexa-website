export default {
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
  ...(process.env.NEXA_STATIC === '1' && { output: 'export' }),
};
