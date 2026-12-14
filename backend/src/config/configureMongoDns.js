const dns = require('node:dns');

const configureMongoDns = () => {
  const dnsServers = (process.env.MONGODB_DNS_SERVERS || '')
    .split(',')
    .map((server) => server.trim())
    .filter(Boolean);

  if (dnsServers.length) dns.setServers(dnsServers);
};

module.exports = configureMongoDns;
