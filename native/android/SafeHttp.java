package io.opennews.app;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.IDN;
import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;
import java.net.URL;
import java.util.Locale;
import java.util.Map;

/**
 * Centralized SSRF-safe HTTP validation and bounded fetch helpers for native Android components.
 */
final class SafeHttp {
    private static final String USER_AGENT = "OpenNews-Android/0.2 (+https://opennews-app.pages.dev)";

    private SafeHttp() {}

    static boolean isAllowedPort(int port) {
        return port == -1 || port == 80 || port == 443 || port == 8080 || port == 8443;
    }

    static boolean isPublicAddress(InetAddress address) {
        if (address == null) return false;
        if (address.isAnyLocalAddress()
            || address.isLoopbackAddress()
            || address.isLinkLocalAddress()
            || address.isSiteLocalAddress()
            || address.isMulticastAddress()) {
            return false;
        }
        byte[] raw = address.getAddress();
        if (address instanceof Inet4Address || raw.length == 4) {
            return isPublicIpv4Bytes(raw, 0);
        }
        if (address instanceof Inet6Address && raw.length == 16) {
            // IPv4-mapped IPv6 ::ffff:0:0/96
            boolean isIpv4Mapped = true;
            for (int i = 0; i < 10; i++) {
                if (raw[i] != 0) {
                    isIpv4Mapped = false;
                    break;
                }
            }
            if (isIpv4Mapped && (raw[10] & 0xff) == 0xff && (raw[11] & 0xff) == 0xff) {
                return isPublicIpv4Bytes(raw, 12);
            }
            int firstByte = raw[0] & 0xff;
            int secondByte = raw[1] & 0xff;
            // IPv6 Unique Local Address (fc00::/7)
            if ((firstByte & 0xfe) == 0xfc) return false;
            // IPv6 Documentation (2001:db8::/32)
            if (firstByte == 0x20 && secondByte == 0x01
                && (raw[2] & 0xff) == 0x0d && (raw[3] & 0xff) == 0xb8) {
                return false;
            }
            // Teredo / discard / unspecified
            if (firstByte == 0x00 || firstByte == 0x01) return false;
            return true;
        }
        return false;
    }

    private static boolean isPublicIpv4Bytes(byte[] bytes, int offset) {
        int b0 = bytes[offset] & 0xff;
        int b1 = bytes[offset + 1] & 0xff;
        int b2 = bytes[offset + 2] & 0xff;
        if (b0 == 0 || b0 == 10 || b0 == 127) return false;
        if (b0 == 100 && b1 >= 64 && b1 <= 127) return false; // CGNAT 100.64.0.0/10
        if (b0 == 169 && b1 == 254) return false; // Link-local
        if (b0 == 172 && b1 >= 16 && b1 <= 31) return false; // Private 172.16.0.0/12
        if (b0 == 192 && b1 == 168) return false; // Private 192.168.0.0/16
        if (b0 == 192 && b1 == 0 && (b2 == 0 || b2 == 2)) return false; // IETF / TEST-NET-1
        if (b0 == 198 && (b1 == 18 || b1 == 19)) return false; // Benchmarking 198.18.0.0/15
        if (b0 == 198 && b1 == 51 && b2 == 100) return false; // TEST-NET-2
        if (b0 == 203 && b1 == 0 && b2 == 113) return false; // TEST-NET-3
        if (b0 >= 224) return false; // Multicast & Reserved 240.0.0.0/4
        return true;
    }

    static boolean isPublicHost(String host) {
        if (host == null || host.isEmpty()) return false;
        for (int i = 0; i < host.length(); i++) {
            char c = host.charAt(i);
            if (c <= 0x20 || c == 0x7F) return false;
        }
        String normalizedDots = host
            .replace('\u3002', '.')
            .replace('\uFF0E', '.')
            .replace('\uFF61', '.');
        String clean = normalizedDots.toLowerCase(Locale.ROOT);
        if (clean.startsWith("[") && clean.endsWith("]")) {
            clean = clean.substring(1, clean.length() - 1);
        } else if (!looksLikeIpLiteral(clean)) {
            try {
                clean = IDN.toASCII(clean, IDN.ALLOW_UNASSIGNED).toLowerCase(Locale.ROOT);
            } catch (IllegalArgumentException ignored) {
                return false;
            }
        }
        while (clean.endsWith(".")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (clean.isEmpty() || clean.contains("..")) return false;
        if ("localhost".equals(clean)
            || clean.endsWith(".localhost")
            || clean.endsWith(".local")
            || clean.endsWith(".localdomain")
            || clean.endsWith(".home.arpa")
            || clean.endsWith(".internal")
            || clean.endsWith(".lan")
            || clean.endsWith(".home")
            || clean.endsWith(".arpa")) {
            return false;
        }
        // Reject raw IPv4/IPv6 literals synchronously without DNS lookup when possible
        if (looksLikeIpLiteral(clean)) {
            try {
                return isPublicAddress(InetAddress.getByName(clean));
            } catch (Exception ignored) {
                return false;
            }
        }
        if (!clean.contains(".")) return false;
        try {
            InetAddress[] resolved = InetAddress.getAllByName(clean);
            if (resolved == null || resolved.length == 0) return false;
            for (InetAddress addr : resolved) {
                if (!isPublicAddress(addr)) return false;
            }
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean looksLikeIpLiteral(String host) {
        if (host.contains(":")) return true;
        for (int i = 0; i < host.length(); i++) {
            char c = host.charAt(i);
            if ((c < '0' || c > '9') && c != '.') return false;
        }
        return true;
    }

    static boolean isSafeWebUrl(String rawUrl) {
        return isSafeUrl(rawUrl, false);
    }

    static boolean isSafeHttpsUrl(String rawUrl) {
        return isSafeUrl(rawUrl, true);
    }

    static boolean isSafeAudioStreamUrl(String rawUrl) {
        return isSafeUrl(rawUrl, true);
    }

    private static boolean isSafeUrl(String rawUrl, boolean httpsOnly) {
        if (rawUrl == null || rawUrl.isEmpty()) return false;
        for (int i = 0; i < rawUrl.length(); i++) {
            char c = rawUrl.charAt(i);
            if (c < 0x20 || c == 0x7F) return false;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.isEmpty()) return false;
        for (int i = 0; i < trimmed.length(); i++) {
            char c = trimmed.charAt(i);
            if (c <= 0x20 || c == 0x7F) return false;
        }
        try {
            URL url = new URL(trimmed);
            String protocol = url.getProtocol().toLowerCase(Locale.ROOT);
            if (httpsOnly ? !"https".equals(protocol) : (!"https".equals(protocol) && !"http".equals(protocol))) {
                return false;
            }
            if (url.getUserInfo() != null && !url.getUserInfo().isEmpty()) {
                return false;
            }
            if (!isAllowedPort(url.getPort())) {
                return false;
            }
            return isPublicHost(url.getHost());
        } catch (Exception ignored) {
            return false;
        }
    }

    static boolean isSameOrigin(URI a, URI b) {
        if (a == null || b == null) return false;
        String schemeA = a.getScheme() == null ? "" : a.getScheme().toLowerCase(Locale.ROOT);
        String schemeB = b.getScheme() == null ? "" : b.getScheme().toLowerCase(Locale.ROOT);
        if (schemeA.isEmpty() || !schemeA.equals(schemeB)) return false;
        String hostA = a.getHost() == null ? "" : normalizeHostForCompare(a.getHost());
        String hostB = b.getHost() == null ? "" : normalizeHostForCompare(b.getHost());
        if (hostA.isEmpty() || !hostA.equals(hostB)) return false;
        return effectivePort(a, schemeA) == effectivePort(b, schemeB);
    }

    private static String normalizeHostForCompare(String host) {
        try {
            return IDN.toASCII(host.trim(), IDN.ALLOW_UNASSIGNED).toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException ignored) {
            return host.trim().toLowerCase(Locale.ROOT);
        }
    }

    private static int effectivePort(URI uri, String scheme) {
        int port = uri.getPort();
        if (port != -1) return port;
        if ("https".equals(scheme)) return 443;
        if ("http".equals(scheme)) return 80;
        return -1;
    }

    static boolean isSensitiveHeader(String name) {
        if (name == null) return false;
        String lower = name.trim().toLowerCase(Locale.ROOT);
        return "authorization".equals(lower)
            || "cookie".equals(lower)
            || "proxy-authorization".equals(lower)
            || "x-api-key".equals(lower)
            || "x-goog-api-key".equals(lower);
    }

    static byte[] readBounded(InputStream input, int maxBytes) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream(Math.min(maxBytes, 16 * 1024));
        byte[] buf = new byte[8192];
        int total = 0;
        int read;
        while ((read = input.read(buf)) != -1) {
            if (total + read > maxBytes) {
                throw new IOException("Response exceeds max bytes: " + maxBytes);
            }
            out.write(buf, 0, read);
            total += read;
        }
        return out.toByteArray();
    }

    static HttpURLConnection openSafeConnection(
        String rawUrl,
        int connectTimeoutMs,
        int readTimeoutMs,
        int maxRedirects,
        Map<String, String> headers
    ) throws IOException {
        String current = rawUrl == null ? "" : rawUrl.trim();
        URI initialUri;
        try {
            initialUri = new URL(current).toURI();
        } catch (Exception err) {
            throw new IOException("Invalid URL: " + current, err);
        }
        for (int hop = 0; hop <= maxRedirects; hop++) {
            if (!isSafeWebUrl(current)) {
                throw new IOException("Unsafe URL blocked: " + current);
            }
            URL url = new URL(current);
            URI currentUri;
            try {
                currentUri = url.toURI();
            } catch (Exception err) {
                throw new IOException("Invalid redirect URL: " + current, err);
            }
            boolean sameOrigin = isSameOrigin(initialUri, currentUri);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(connectTimeoutMs);
            conn.setReadTimeout(readTimeoutMs);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            if (headers != null) {
                for (Map.Entry<String, String> entry : headers.entrySet()) {
                    if (!sameOrigin && isSensitiveHeader(entry.getKey())) {
                        continue;
                    }
                    conn.setRequestProperty(entry.getKey(), entry.getValue());
                }
            }
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("Redirect without Location header");
                }
                current = new URL(url, location).toString().trim();
                continue;
            }
            return conn;
        }
        throw new IOException("Too many redirects");
    }
}
