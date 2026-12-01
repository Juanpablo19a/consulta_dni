const { proxyApisPeru } = require('../_proxy');

module.exports = async function handler(req, res) {
  return proxyApisPeru(req, res, 'dni', req.query.dni);
};
