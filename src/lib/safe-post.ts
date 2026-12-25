import { lookup as dnsLookup, LookupAddress } from "dns";
import http from "http";
import https from "https";
import { BlockList, isIP, LookupFunction } from "net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");

export function isPrivateAddress(ip: string) {
  const family = isIP(ip);
  // IPv6: only global unicast (2000::/3) is public; 2002::/16 embeds an IPv4 address.
  if (family === 6) return !/^[23][0-9a-f]{3}:/i.test(ip) || /^2002:/i.test(ip);
  return family === 0 || blocked.check(ip, "ipv4");
}

const publicLookup: LookupFunction = (host, opts, cb) =>
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    const addrs = (list as unknown as LookupAddress[]) || [];
    if (err) return cb(err, "", 0);
    if (!addrs.length || addrs.some((a) => isPrivateAddress(a.address))) return cb(new Error("Private address blocked"), "", 0);
    if (opts.all) return cb(null, addrs);
    cb(null, addrs[0].address, addrs[0].family);
  });

/** POST to a customer-supplied URL. Never reaches this server's own or private network; does not follow redirects. */
export function safePost(url: string, data: unknown, headers: Record<string, string> = {}): Promise<number> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Only http(s) URLs are allowed");
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isPrivateAddress(host)) throw new Error("Private address blocked");
    const payload = JSON.stringify(data);
    const req = (u.protocol === "https:" ? https : http).request(
      u,
      { method: "POST", lookup: publicLookup, signal: AbortSignal.timeout(10_000), headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload), ...headers } },
      (res) => { res.resume(); resolve(res.statusCode || 0); },
    );
    req.on("error", reject);
    req.end(payload);
  });
}
