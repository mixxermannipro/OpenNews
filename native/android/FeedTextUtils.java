package io.opennews.app;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Shared text sanitization, entity decoding, strict date parsing, hashing, and LRU eviction utilities.
 */
final class FeedTextUtils {
    private static final Pattern HTML_TAG = Pattern.compile("<[^>]*>");
    private static final Pattern WHITESPACE = Pattern.compile("\\s+");
    private static final Pattern NUMERIC_ENTITY = Pattern.compile("&#(x?[0-9a-fA-F]+);");

    private static final String[] DATE_FORMATS = {
        "EEE, dd MMM yyyy HH:mm:ss Z",
        "EEE, d MMM yyyy HH:mm:ss Z",
        "EEE, dd MMM yyyy HH:mm:ss zzz",
        "dd MMM yyyy HH:mm:ss Z",
        "yyyy-MM-dd'T'HH:mm:ss.SSSXXX",
        "yyyy-MM-dd'T'HH:mm:ssXXX",
        "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
        "yyyy-MM-dd'T'HH:mm:ss'Z'",
        "yyyy-MM-dd HH:mm:ss",
    };

    private FeedTextUtils() {}

    static String cleanText(String raw) {
        if (raw == null || raw.isEmpty()) return "";
        String stripped = HTML_TAG.matcher(raw).replaceAll(" ");
        String decoded = decodeEntities(stripped);
        return WHITESPACE.matcher(decoded).replaceAll(" ").trim();
    }

    static String decodeEntities(String input) {
        if (input == null || !input.contains("&")) return input == null ? "" : input;
        String text = input
            .replace("&nbsp;", " ")
            .replace("&amp;", "&")
            .replace("&quot;", "\"")
            .replace("&apos;", "'")
            .replace("&#39;", "'")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&ndash;", "–")
            .replace("&mdash;", "—")
            .replace("&hellip;", "…")
            .replace("&laquo;", "«")
            .replace("&raquo;", "»")
            .replace("&bdquo;", "„")
            .replace("&ldquo;", "“")
            .replace("&rdquo;", "”")
            .replace("&auml;", "ä")
            .replace("&ouml;", "ö")
            .replace("&uuml;", "ü")
            .replace("&Auml;", "Ä")
            .replace("&Ouml;", "Ö")
            .replace("&Uuml;", "Ü")
            .replace("&szlig;", "ß");

        Matcher matcher = NUMERIC_ENTITY.matcher(text);
        StringBuffer sb = new StringBuffer();
        while (matcher.find()) {
            String token = matcher.group(1);
            try {
                int codePoint = token != null && (token.startsWith("x") || token.startsWith("X"))
                    ? Integer.parseInt(token.substring(1), 16)
                    : Integer.parseInt(token);
                if (Character.isValidCodePoint(codePoint)) {
                    matcher.appendReplacement(sb, Matcher.quoteReplacement(new String(Character.toChars(codePoint))));
                }
            } catch (Exception ignored) {
                // Keep original entity if invalid
            }
        }
        matcher.appendTail(sb);
        return sb.toString();
    }

    static long parseDateMillis(String raw) {
        if (raw == null) return 0L;
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) return 0L;
        for (String pattern : DATE_FORMATS) {
            try {
                SimpleDateFormat fmt = new SimpleDateFormat(pattern, Locale.US);
                fmt.setLenient(false);
                if (pattern.endsWith("'Z'") || pattern.equals("yyyy-MM-dd HH:mm:ss")) {
                    fmt.setTimeZone(TimeZone.getTimeZone("UTC"));
                }
                Date parsed = fmt.parse(trimmed);
                if (parsed != null) return parsed.getTime();
            } catch (ParseException ignored) {
                // Try next format
            }
        }
        return 0L;
    }

    static String sha256Prefix(String input, int hexChars) {
        if (input == null) return "";
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(hexChars);
            for (int i = 0; i < digest.length && sb.length() < hexChars; i++) {
                sb.append(String.format(Locale.ROOT, "%02x", digest[i] & 0xff));
            }
            return sb.length() > hexChars ? sb.substring(0, hexChars) : sb.toString();
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }

    static void evictOldestByTotalBytes(File dir, long maxBytes) {
        if (dir == null || !dir.isDirectory()) return;
        File[] files = dir.listFiles();
        if (files == null || files.length == 0) return;
        long total = 0L;
        for (File f : files) {
            if (f.isFile()) total += f.length();
        }
        if (total <= maxBytes) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified));
        for (File f : files) {
            if (!f.isFile()) continue;
            long len = f.length();
            if (f.delete()) {
                total -= len;
                if (total <= maxBytes) break;
            }
        }
    }

    static void evictOldestByFileCount(File dir, int maxFiles) {
        if (dir == null || !dir.isDirectory()) return;
        File[] files = dir.listFiles();
        if (files == null || files.length <= maxFiles) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified));
        int toRemove = files.length - maxFiles;
        for (int i = 0; i < toRemove; i++) {
            //noinspection ResultOfMethodCallIgnored
            files[i].delete();
        }
    }
}
