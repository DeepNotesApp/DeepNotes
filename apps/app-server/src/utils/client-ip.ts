import type { IncomingHttpHeaders } from 'http';
import { BlockList, isIP } from 'net';

// Requests reach the app server through Cloudflare and then a local reverse
// proxy. The address that failed logins are counted against has to be the
// visitor's, and must not be something the visitor can choose.

// https://www.cloudflare.com/ips/
const CLOUDFLARE_RANGES = [
  '173.245.48.0/20',
  '103.21.244.0/22',
  '103.22.200.0/22',
  '103.31.4.0/22',
  '141.101.64.0/18',
  '108.162.192.0/18',
  '190.93.240.0/20',
  '188.114.96.0/20',
  '197.234.240.0/22',
  '198.41.128.0/17',
  '162.158.0.0/15',
  '104.16.0.0/13',
  '104.24.0.0/14',
  '172.64.0.0/13',
  '131.0.72.0/22',
  '2400:cb00::/32',
  '2606:4700::/32',
  '2803:f800::/32',
  '2405:b500::/32',
  '2405:8100::/32',
  '2a06:98c0::/29',
  '2c0f:f248::/32',
];

// Where a reverse proxy on the same machine or Docker network connects from
const PRIVATE_RANGES = [
  '127.0.0.0/8',
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '::1/128',
  'fc00::/7',
];

function toBlockList(ranges: string[]) {
  const blockList = new BlockList();

  for (const range of ranges) {
    const [address, prefix] = range.split('/');

    blockList.addSubnet(
      address,
      Number(prefix),
      isIP(address) === 6 ? 'ipv6' : 'ipv4',
    );
  }

  return blockList;
}

const cloudflare = toBlockList(CLOUDFLARE_RANGES);
const privateNetwork = toBlockList(PRIVATE_RANGES);

function isIn(blockList: BlockList, address: string) {
  const family = isIP(address);

  return (
    family !== 0 && blockList.check(address, family === 6 ? 'ipv6' : 'ipv4')
  );
}

// IPv4 addresses arrive as '::ffff:1.2.3.4' on dual-stack sockets
const normalize = (address: string) =>
  address.trim().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');

/**
 * What limits count an address as. An IPv6 visitor holds at least a /64 and can
 * change address within it at will, so the whole /64 counts as one.
 */
export function ipLimitKey(ip: string) {
  const address = normalize(ip).split('%')[0];

  if (isIP(address) !== 6) {
    return address;
  }

  // A trailing dotted IPv4 part stands for the last two groups
  const [head, tail] = address
    .replace(/\d+\.\d+\.\d+\.\d+$/, '0:0')
    .split('::');

  const groups = (part?: string) => (part ? part.split(':') : []);
  const before = groups(head);
  const after = groups(tail);

  const all =
    tail == null
      ? before
      : [
          ...before,
          ...Array(8 - before.length - after.length).fill('0'),
          ...after,
        ];

  return `${all
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(':')}::/64`;
}

export function getClientIp(request: {
  headers: IncomingHttpHeaders;
  socket: { remoteAddress?: string };
  trustedClientIp?: string;
}) {
  // A Cloudflare Worker is told by Cloudflare itself
  if (request.trustedClientIp != null) {
    return request.trustedClientIp;
  }

  let peer = normalize(request.socket.remoteAddress ?? '');

  // Behind a local proxy, the last forwarded address is the one the proxy saw.
  // Everything before it was supplied by the other side.

  const forwardedFor = String(request.headers['x-forwarded-for'] ?? '');
  const lastForwarded = normalize(forwardedFor.split(',').at(-1) ?? '');

  if (isIn(privateNetwork, peer) && isIP(lastForwarded) !== 0) {
    peer = lastForwarded;
  }

  // Only Cloudflare may say who the visitor is

  const connectingIp = normalize(
    String(request.headers['cf-connecting-ip'] ?? ''),
  );

  if (isIn(cloudflare, peer) && isIP(connectingIp) !== 0) {
    return connectingIp;
  }

  return peer;
}
