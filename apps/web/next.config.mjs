export default {
  reactStrictMode: true,
  // old routes now live on the single washer screen
  async redirects() {
    return [
      { source: "/booking/:id", destination: "/wash/:id", permanent: false },
      { source: "/booking", destination: "/wash", permanent: false },
      { source: "/session/:id", destination: "/wash", permanent: false },
    ];
  },
};
