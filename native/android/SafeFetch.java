package io.opennews.app;

import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "SafeFetch")
public class SafeFetch extends Plugin {
    static final int DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
    static final int MAX_ALLOWED_BYTES = 5 * 1024 * 1024;

    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    static String normalizeMime(String contentType) {
        if (contentType == null) return "";
        int semi = contentType.indexOf(';');
        return (semi >= 0 ? contentType.substring(0, semi) : contentType)
            .trim()
            .toLowerCase(Locale.ROOT);
    }

    static boolean isAllowedImageMime(String contentType) {
        String mime = normalizeMime(contentType);
        return "image/jpeg".equals(mime)
            || "image/jpg".equals(mime)
            || "image/png".equals(mime)
            || "image/webp".equals(mime)
            || "image/gif".equals(mime)
            || "image/avif".equals(mime);
    }

    @PluginMethod
    public void fetchImage(PluginCall call) {
        String rawUrl = call.getString("url", "");
        int requestedMax = call.getInt("maxBytes", DEFAULT_MAX_BYTES);
        int maxBytes = Math.max(1, Math.min(MAX_ALLOWED_BYTES, requestedMax));

        if (!SafeHttp.isSafeWebUrl(rawUrl)) {
            call.reject("Unsichere Bildadresse blockiert.");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = SafeHttp.openSafeConnection(
                    rawUrl,
                    8_000,
                    10_000,
                    4,
                    Collections.singletonMap("Accept", "image/*")
                );
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    call.reject("Bildabruf fehlgeschlagen (" + status + ").");
                    return;
                }
                String contentType = conn.getContentType();
                if (!isAllowedImageMime(contentType)) {
                    call.reject("Nicht unterstützter Bildtyp.");
                    return;
                }
                long declaredLength = conn.getContentLengthLong();
                if (declaredLength > maxBytes) {
                    call.reject("Bild überschreitet das Größenlimit.");
                    return;
                }
                byte[] bytes;
                try (InputStream in = conn.getInputStream()) {
                    bytes = SafeHttp.readBounded(in, maxBytes);
                }
                if (bytes.length == 0) {
                    call.reject("Leere Bildantwort.");
                    return;
                }
                JSObject result = new JSObject();
                result.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
                result.put("contentType", normalizeMime(contentType));
                call.resolve(result);
            } catch (Exception | OutOfMemoryError err) {
                call.reject("Sicherer Bildabruf fehlgeschlagen.");
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
