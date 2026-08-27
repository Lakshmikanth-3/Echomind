/**
 * SIWE (Sign-In with Ethereum) authentication middleware.
 * Env vars: JWT_SECRET
 */

const { SiweMessage } = require('siwe');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'echomind-demo-secret-change-in-production';
const nonces = new Map(); // address -> nonce (in-memory; use Redis in production)

/**
 * Generate a nonce for a wallet address.
 */
function generateNonce(address) {
  const nonce = Math.random().toString(36).slice(2, 11);
  nonces.set(address.toLowerCase(), nonce);
  return nonce;
}

/**
 * Verify a SIWE message + signature, return JWT.
 */
async function verifySiwe(message, signature) {
  const siweMessage = new SiweMessage(message);
  const result = await siweMessage.verify({ signature });
  if (!result.success) throw new Error('SIWE verification failed');

  const address = siweMessage.address.toLowerCase();
  const storedNonce = nonces.get(address);
  if (storedNonce && siweMessage.nonce !== storedNonce) {
    throw new Error('Nonce mismatch');
  }
  nonces.delete(address);

  const token = jwt.sign({ address, chainId: siweMessage.chainId }, JWT_SECRET, { expiresIn: '24h' });
  return { token, address };
}

/**
 * Express middleware: validate Authorization Bearer JWT.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET);
    req.walletAddress = payload.address;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { generateNonce, verifySiwe, requireAuth };
