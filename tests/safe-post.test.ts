import { describe, expect, it } from "vitest";
import { isPrivateAddress, safePost } from "../src/lib/safe-post";

describe("safePost", () => {
  it("classifies private and public addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "nope"]) expect(isPrivateAddress(ip)).toBe(true);
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPrivateAddress(ip)).toBe(false);
  });
  it("refuses local targets", async () => {
    for (const u of ["http://127.0.0.1:3380/", "http://localhost:3380/", "http://2130706433/", "http://[::1]/", "file:///etc/passwd"]) await expect(safePost(u, {})).rejects.toThrow();
  });
});
