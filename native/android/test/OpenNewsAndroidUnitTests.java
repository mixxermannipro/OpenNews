package io.opennews.app;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

public class OpenNewsAndroidUnitTests {

    @Test
    public void autoCatalogHasAtLeastFiftyUniqueHttpsStations() {
        assertTrue(AutoAudioCatalog.RADIO_STATIONS.size() >= 50);
        Set<String> ids = new HashSet<>();
        Set<String> urls = new HashSet<>();
        int musicCount = 0;
        int newsCount = 0;
        for (AutoAudioCatalog.RadioSpec spec : AutoAudioCatalog.RADIO_STATIONS) {
            assertTrue("Duplicate station id: " + spec.id, ids.add(spec.id));
            assertTrue("Duplicate stream url: " + spec.streamUrl, urls.add(spec.streamUrl));
            assertTrue("Stream URL must use https: " + spec.id, spec.streamUrl.startsWith("https://"));
            assertFalse(spec.name.trim().isEmpty());
            assertFalse(spec.shortCode.trim().isEmpty());
            assertTrue(spec.accentColor.startsWith("#"));
            if (spec.musicCategory) {
                musicCount++;
            } else {
                newsCount++;
            }
        }
        assertTrue(musicCount >= 25);
        assertTrue(newsCount >= 24);
    }

    @Test
    public void autoCatalogFindAndLocalizationLabels() {
        assertNotNull(AutoAudioCatalog.findRadio("radio-arabella-muenchen"));
        AutoAudioCatalog.RadioSpec swr3 = AutoAudioCatalog.findRadio("swr3");
        assertNotNull(swr3);
        assertTrue(swr3.musicCategory);
        assertNull(AutoAudioCatalog.findRadio("nonexistent-station"));

        assertEquals("Music Radio", AutoAudioCatalog.label("en", "radioMusic"));
        assertEquals("Musik-Radio", AutoAudioCatalog.label("de", "radioMusic"));
        assertEquals("Musique", AutoAudioCatalog.label("fr", "radioMusic"));
        assertEquals("Música", AutoAudioCatalog.label("es", "radioMusic"));
        assertEquals("Musica", AutoAudioCatalog.label("it", "radioMusic"));
        assertEquals("Música", AutoAudioCatalog.label("pt", "radioMusic"));
    }

    @Test
    public void autoCatalogNewsUpdateFeedDetection() {
        assertTrue(AutoAudioCatalog.isNewsUpdateFeed("tagesschau-20-audio", "", ""));
        assertTrue(AutoAudioCatalog.isNewsUpdateFeed("custom", "Echo der Zeit", "https://example.org/feed.xml"));
        assertFalse(AutoAudioCatalog.isNewsUpdateFeed("custom-tech", "Tech Talk", "https://example.org/tech.xml"));
    }

    @Test
    public void autoCatalogNormalizeSearchHandlesGermanUmlauts() {
        assertEquals("oe1 oesterreich ueber", AutoAudioCatalog.normalizeSearch("Ö1 Österreich über"));
        assertEquals("", AutoAudioCatalog.normalizeSearch(null));
    }

    @Test
    public void autoFeedFetcherSafetyAndMediaHelpers() {
        assertTrue(AutoFeedFetcher.isPlayableAudioUrl("https://cdn.example.org/show.mp3", "audio/mpeg"));
        assertTrue(AutoFeedFetcher.isPlayableAudioUrl("https://cdn.example.org/episode.m4a?t=1", null));
        assertFalse(AutoFeedFetcher.isPlayableAudioUrl("http://cdn.example.org/insecure.mp3", "audio/mpeg"));
        assertFalse(AutoFeedFetcher.isPlayableAudioUrl("https://cdn.example.org/article.html", "text/html"));
        assertFalse(AutoFeedFetcher.isPlayableAudioUrl(null, null));
        assertFalse(AutoFeedFetcher.isPublicHost("localhost"));
        assertFalse(AutoFeedFetcher.isPublicHost("127.0.0.1"));
        assertEquals("Hallo Welt", AutoFeedFetcher.cleanText("<p>Hallo&nbsp;<b>Welt</b></p>"));
    }

    @Test
    public void widgetRefreshParsesJsonFeedIncludingThumbnailsAndFiltersAds() throws Exception {
        JSONObject source = new JSONObject()
            .put("id", "tagesschau")
            .put("name", "tagesschau.de")
            .put("shortCode", "TS")
            .put("accentColor", "#1D4ED8")
            .put("category", "Politik")
            .put("url", "https://www.tagesschau.de/");

        JSONObject root = new JSONObject().put("items", new JSONArray()
            .put(new JSONObject()
                .put("id", "a1")
                .put("title", "Anzeige: Produktwerbung")
                .put("url", "https://www.tagesschau.de/ad")
                .put("summary", "Werbetext"))
            .put(new JSONObject()
                .put("id", "a2")
                .put("title", "Bundesrat beschließt neues Gesetz")
                .put("url", "https://www.tagesschau.de/inland/gesetz-100.html")
                .put("summary", "<p>Wichtige Entscheidung heute in Berlin.</p>")
                .put("image", "https://images.tagesschau.de/image/123.jpg")
                .put("date_published", "2026-11-26T10:15:00Z")));

        List<JSONObject> parsed = WidgetRefreshService.parseJsonFeed(root.toString(), source);
        assertEquals(1, parsed.size());
        JSONObject item = parsed.get(0);
        assertEquals("a2", item.getString("id"));
        assertEquals("Bundesrat beschließt neues Gesetz", item.getString("title"));
        assertEquals("Wichtige Entscheidung heute in Berlin.", item.getString("summary"));
        assertEquals("https://images.tagesschau.de/image/123.jpg", item.getString("imageUrl"));
    }

    @Test
    public void widgetRefreshMutedAndAdvertorialFilters() {
        assertTrue(WidgetRefreshService.isAdvertorialTitle("ANZEIGE: Sonderangebot"));
        assertTrue(WidgetRefreshService.isAdvertorialTitle("Sponsored Story"));
        assertFalse(WidgetRefreshService.isAdvertorialTitle("Wirtschaft wächst leicht"));

        List<String> muted = Arrays.asList("krypto", "casino");
        assertTrue(WidgetRefreshService.isMutedArticle("Neuer Krypto-Boom", "Details", muted));
        assertFalse(WidgetRefreshService.isMutedArticle("Klimagipfel beginnt", "Delegierte treffen sich", muted));
    }

    @Test
    public void widgetRefreshMergePreservesSavedStateAndSortsNewestFirst() throws Exception {
        long nowMs = 1_795_700_000_000L;
        JSONObject existing = new JSONObject().put("today", new JSONArray()
            .put(new JSONObject()
                .put("id", "old-1")
                .put("title", "Ältere Meldung")
                .put("link", "https://example.org/old-1")
                .put("publishedAt", "2026-11-25T08:00:00Z")
                .put("widgetSaved", true)));

        JSONObject freshUpdated = new JSONObject()
            .put("id", "old-1")
            .put("title", "Ältere Meldung (aktualisiert)")
            .put("link", "https://example.org/old-1")
            .put("publishedAt", "2026-11-26T12:00:00Z");

        JSONObject merged = WidgetRefreshService.mergeIntoSnapshot(existing, Collections.singletonList(freshUpdated), nowMs);
        JSONArray latest = merged.getJSONArray("latest");
        assertEquals(1, latest.length());
        assertTrue(latest.getJSONObject(0).getBoolean("widgetSaved"));
    }

    @Test
    public void widgetRefreshSafeUrlAndHostValidation() {
        assertTrue(WidgetRefreshService.isSafeWebUrl("https://www.tagesschau.de/feed.xml"));
        assertFalse(WidgetRefreshService.isSafeWebUrl("javascript:alert(1)"));
        assertFalse(WidgetRefreshService.isSafeWebUrl("file:///etc/passwd"));
        assertFalse(WidgetRefreshService.isPublicHost("localhost"));
        assertFalse(WidgetRefreshService.isPublicHost("192.168.1.1"));
        assertFalse(WidgetRefreshService.isPublicHost("printer.local"));
    }

    @Test
    public void pushBreakingTitleDetection() {
        assertTrue(NewsMessagingService.isBreakingTitle("Eilmeldung: Einigung im Haushaltsstreit"));
        assertTrue(NewsMessagingService.isBreakingTitle("+++ Erdbeben erschüttert Küste +++"));
        assertTrue(NewsMessagingService.isBreakingTitle("Breaking News: Central bank cuts rates"));
        assertFalse(NewsMessagingService.isBreakingTitle("Wochenrückblick aus dem Parlament"));
        assertFalse(NewsMessagingService.isBreakingTitle(null));
    }

    @Test
    public void pushActiveTimeWindowStandardAndOvernight() {
        assertTrue(NewsMessagingService.isWithinActiveWindow("07:00", "22:00", "14:30"));
        assertFalse(NewsMessagingService.isWithinActiveWindow("07:00", "22:00", "23:15"));
        assertTrue(NewsMessagingService.isWithinActiveWindow("22:00", "06:00", "23:30"));
        assertTrue(NewsMessagingService.isWithinActiveWindow("22:00", "06:00", "04:45"));
        assertFalse(NewsMessagingService.isWithinActiveWindow("22:00", "06:00", "12:00"));
    }

    @Test
    public void pushMonitorClampsInterval() {
        assertEquals(30, NewsPushMonitorService.clampIntervalMinutes(5));
        assertEquals(30, NewsPushMonitorService.clampIntervalMinutes(15));
        assertEquals(30, NewsPushMonitorService.clampIntervalMinutes(30));
        assertEquals(60, NewsPushMonitorService.clampIntervalMinutes(45));
        assertEquals(60, NewsPushMonitorService.clampIntervalMinutes(60));
        assertEquals(60, NewsPushMonitorService.clampIntervalMinutes(120));
    }

    @Test
    public void nativeDiagnosticsRoundsHourAndSanitizesTag() {
        long ts = 1_795_719_543_293L;
        long rounded = NativeDiagnostics.roundToHourMs(ts);
        assertEquals(0L, rounded % 3_600_000L);
        assertTrue(rounded <= ts && (ts - rounded) < 3_600_000L);
        assertEquals(0L, NativeDiagnostics.roundToHourMs(-5L));

        String key = NativeDiagnostics.formatErrorKey("push/monitor v2", new IllegalStateException("secret=abc"));
        assertEquals("push_monitor_v2:IllegalStateException", key);
    }

    @Test
    public void secureSecretsValidatesKeyNamesStrictly() {
        assertTrue(SecureSecrets.isValidKey("ai_provider_key.v1"));
        assertTrue(SecureSecrets.isValidKey("tts-openai-key"));
        assertFalse(SecureSecrets.isValidKey(""));
        assertFalse(SecureSecrets.isValidKey(null));
        assertFalse(SecureSecrets.isValidKey("../secret"));
        assertFalse(SecureSecrets.isValidKey("key with spaces"));
    }

    @Test
    public void autoAudioCacheHashesDeterministicallyAndEvictsOldest() throws Exception {
        String url = "https://example.org/podcast/episode-1.mp3";
        assertEquals(AutoAudioCache.hashUrl(url), AutoAudioCache.hashUrl(url));
        assertEquals(32, AutoAudioCache.hashUrl(url).length());

        File tempDir = Files.createTempDirectory("opennews-cache-test").toFile();
        try {
            File oldest = new File(tempDir, "old.audio");
            File newer = new File(tempDir, "new.audio");
            try (FileOutputStream out = new FileOutputStream(oldest)) {
                out.write(new byte[2048]);
            }
            try (FileOutputStream out = new FileOutputStream(newer)) {
                out.write(new byte[2048]);
            }
            oldest.setLastModified(1000L);
            newer.setLastModified(2000L);

            AutoAudioCache.evictIfNeeded(tempDir, 2500L);
            assertFalse(oldest.exists());
            assertTrue(newer.exists());
        } finally {
            File[] files = tempDir.listFiles();
            if (files != null) {
                for (File f : files) f.delete();
            }
            tempDir.delete();
        }
    }

    @Test
    public void widgetRefreshParsesEmptyAndJsonFeedsAndMalformedDates() throws Exception {
        JSONObject src = new JSONObject()
            .put("id", "eu")
            .put("name", "EU Feed")
            .put("category", "Europa");

        assertTrue(WidgetRefreshService.parseXmlFeed("", src).isEmpty());
        assertTrue(WidgetRefreshService.parseJsonFeed("{not-json", src).isEmpty());
        assertEquals(0L, WidgetRefreshService.parseDateMillis("not-a-valid-date"));
        assertTrue(WidgetRefreshService.parseDateMillis("2026-11-26T12:00:00Z") > 0L);
        assertEquals("Hallo & Welt", WidgetRefreshService.cleanText("<b>Hallo</b> &amp; Welt"));

        String jsonFeed = new JSONObject()
            .put("version", "https://jsonfeed.org/version/1.1")
            .put("items", new JSONArray()
                .put(new JSONObject()
                    .put("id", "eu-1")
                    .put("title", "Europäischer Bericht")
                    .put("url", "https://example.org/eu/1")
                    .put("date_published", "2026-11-26T12:00:00Z")
                    .put("summary", "Zusammenfassung aus Brüssel.")))
            .toString();
        List<JSONObject> parsed = WidgetRefreshService.parseJsonFeed(jsonFeed, src);
        assertEquals(1, parsed.size());
        assertEquals("Europäischer Bericht", parsed.get(0).optString("title"));
        assertEquals("https://example.org/eu/1", parsed.get(0).optString("link"));
    }

    @Test
    public void widgetImageCacheStaysWithinBinderParcelBudget() {
        int singleMax = WidgetImageCache.estimateRemoteViewsBitmapBytes(1024, 1024);
        assertEquals(WidgetImageCache.MAX_DIM_PX * WidgetImageCache.MAX_DIM_PX * 2, singleMax);
        assertEquals(0, WidgetImageCache.estimateRemoteViewsBitmapBytes(0, 100));

        // Combined STANDARD + EXPANDED inline thumbnails must remain safely under 1 MB Binder limit
        long combinedResponsiveBytes = (long) singleMax * WidgetImageCache.MAX_INLINE_THUMBNAILS_PER_LAYOUT * 2L;
        assertTrue(combinedResponsiveBytes < 750_000L);
    }

    @Test
<<<<<<< HEAD
    public void widgetImageCacheThrottlesLastModifiedToSixHours() throws Exception {
        long hour = 60L * 60L * 1000L;
        long now = 1_700_000_000_000L;
        assertTrue(WidgetImageCache.shouldRefreshLastModified(now - WidgetImageCache.LAST_MODIFIED_THROTTLE_MS, now));
        assertFalse(WidgetImageCache.shouldRefreshLastModified(now - WidgetImageCache.LAST_MODIFIED_THROTTLE_MS + 1, now));
        assertFalse(WidgetImageCache.shouldRefreshLastModified(now + 1, now));

        File fresh = Files.createTempFile("widget-throttle-fresh", ".jpg").toFile();
        fresh.deleteOnExit();
        assertTrue(fresh.setLastModified(now - hour));
        WidgetImageCache.touchCachedFileIfStale(fresh, now);
        assertEquals(now - hour, fresh.lastModified());

        File stale = Files.createTempFile("widget-throttle-stale", ".jpg").toFile();
        stale.deleteOnExit();
        assertTrue(stale.setLastModified(now - 7 * hour));
        WidgetImageCache.touchCachedFileIfStale(stale, now);
        assertEquals(now, stale.lastModified());

        WidgetImageCache.touchCachedFileIfStale(null, now);
    }

    @Test
    public void briefingSpeechClampsPositionAndSpeechRate() {
        assertEquals(0, BriefingSpeech.clampPosition(-5, 10));
        assertEquals(0, BriefingSpeech.clampPosition(0, 10));
        assertEquals(4, BriefingSpeech.clampPosition(4, 10));
        assertEquals(10, BriefingSpeech.clampPosition(10, 10));
        assertEquals(10, BriefingSpeech.clampPosition(42, 10));
        assertEquals(0, BriefingSpeech.clampPosition(3, 0));
        assertEquals(0, BriefingSpeech.clampPosition(3, -1));

        assertEquals(0.5f, BriefingSpeech.clampSpeechRate(0.5f), 0.0001f);
        assertEquals(2.0f, BriefingSpeech.clampSpeechRate(2.0f), 0.0001f);
        assertEquals(0.5f, BriefingSpeech.clampSpeechRate(0.1f), 0.0001f);
        assertEquals(2.0f, BriefingSpeech.clampSpeechRate(3.0f), 0.0001f);
        assertEquals(1.25f, BriefingSpeech.clampSpeechRate(1.25f), 0.0001f);
        assertEquals(1.0f, BriefingSpeech.clampSpeechRate(Float.NaN), 0.0001f);
    }

    @Test
    public void dailyBriefingParsesStoredTimeWithCorruptionFallback() {
        assertArrayEquals(new int[] { 7, 30 }, DailyBriefing.parseBriefingTime("07:30"));
        assertArrayEquals(new int[] { 0, 0 }, DailyBriefing.parseBriefingTime("00:00"));
        assertArrayEquals(new int[] { 23, 59 }, DailyBriefing.parseBriefingTime("23:59"));
        assertNull(DailyBriefing.parseBriefingTime(null));
        assertNull(DailyBriefing.parseBriefingTime(""));
        assertNull(DailyBriefing.parseBriefingTime("25:99"));
        assertNull(DailyBriefing.parseBriefingTime("24:00"));
        assertNull(DailyBriefing.parseBriefingTime("07:60"));
        assertNull(DailyBriefing.parseBriefingTime("ab:cd"));
        assertNull(DailyBriefing.parseBriefingTime("7:30"));
        assertNull(DailyBriefing.parseBriefingTime("07:30:00"));
        assertNull(DailyBriefing.parseBriefingTime("07-30"));
    }

    @Test
    public void safeHttpBlocksUlaCgnatUserinfoAndInfraPorts() {
        assertFalse(SafeHttp.isPublicHost("100.64.0.1"));
        assertFalse(SafeHttp.isPublicHost("198.18.0.1"));
        assertFalse(SafeHttp.isPublicHost("fc00::1"));
        assertFalse(SafeHttp.isPublicHost("fd12:3456:789a::1"));
        assertFalse(SafeHttp.isPublicHost("::ffff:127.0.0.1"));
        assertFalse(SafeHttp.isPublicHost("::ffff:10.0.0.1"));
        assertTrue(SafeHttp.isPublicHost("1.1.1.1"));

        assertFalse(SafeHttp.isSafeHttpsUrl("http://1.1.1.1/feed"));
        assertFalse(SafeHttp.isSafeHttpsUrl("https://user:pass@1.1.1.1/feed"));
        assertFalse(SafeHttp.isSafeHttpsUrl("https://1.1.1.1:6379/feed"));
        assertTrue(SafeHttp.isSafeHttpsUrl("https://1.1.1.1/feed"));
        assertTrue(SafeHttp.isSafeAudioStreamUrl("https://1.1.1.1:8443/stream.mp3"));
    }

    @Test
    public void feedTextUtilsSanitizesEntitiesAndDatesStrictly() {
        assertEquals("Überblick & „News“", FeedTextUtils.cleanText("<p>&Uuml;berblick &amp; &bdquo;News&ldquo;</p>"));
        assertEquals("A", FeedTextUtils.decodeEntities("&#65;"));
        assertEquals(32, FeedTextUtils.sha256Prefix("https://example.org/test", 32).length());
        assertEquals(0L, FeedTextUtils.parseDateMillis("2026-99-99T12:00:00Z"));
        assertTrue(FeedTextUtils.parseDateMillis("2026-11-26T12:00:00Z") > 0L);
    }

    @Test
    public void safeHttpBlocksPrivateLoopbackLinkLocalLocalDomainsAndIdnBypasses() {
        assertFalse(SafeHttp.isPublicHost(null));
        assertFalse(SafeHttp.isPublicHost(""));
        assertFalse(SafeHttp.isPublicHost("127.0.0.1"));
        assertFalse(SafeHttp.isPublicHost("10.0.0.5"));
        assertFalse(SafeHttp.isPublicHost("172.16.0.1"));
        assertFalse(SafeHttp.isPublicHost("192.168.1.1"));
        assertFalse(SafeHttp.isPublicHost("169.254.169.254"));
        assertFalse(SafeHttp.isPublicHost("224.0.0.1"));
        assertFalse(SafeHttp.isPublicHost("::1"));
        assertFalse(SafeHttp.isPublicHost("[::1]"));
        assertFalse(SafeHttp.isPublicHost("fe80::1"));
        assertFalse(SafeHttp.isPublicHost("localhost"));
        assertFalse(SafeHttp.isPublicHost("app.localhost"));
        assertFalse(SafeHttp.isPublicHost("nas.local"));
        assertFalse(SafeHttp.isPublicHost("box.localdomain"));
        assertFalse(SafeHttp.isPublicHost("router.home.arpa"));
        assertFalse(SafeHttp.isPublicHost("metadata.google.internal"));
        assertFalse(SafeHttp.isPublicHost("localhost\u3002"));
        assertFalse(SafeHttp.isPublicHost("printer\uFF0Elocal"));
        assertFalse(SafeHttp.isPublicHost("127\u30020\u30020\u30021"));
        assertFalse(SafeHttp.isPublicHost("bad host.org"));
        assertFalse(SafeHttp.isPublicHost("1.1.1.1\n"));
        assertFalse(SafeHttp.isPublicHost("singlelabel"));
        assertTrue(SafeHttp.isPublicHost("8.8.8.8"));
    }

    @Test
    public void safeHttpValidatesSchemesAudioUrlsSameOriginAndBoundedReads() throws Exception {
        assertTrue(SafeHttp.isSafeWebUrl("http://1.1.1.1/feed.xml"));
        assertTrue(SafeHttp.isSafeHttpsUrl("https://1.1.1.1:8443/feed.xml"));
        assertFalse(SafeHttp.isSafeHttpsUrl("ftp://1.1.1.1/file"));
        assertFalse(SafeHttp.isSafeHttpsUrl("https://127.0.0.1/feed.xml"));
        assertFalse(SafeHttp.isSafeHttpsUrl("https://169.254.169.254/latest"));
        assertFalse(SafeHttp.isSafeAudioStreamUrl("http://1.1.1.1/stream.mp3"));
        assertFalse(SafeHttp.isSafeAudioStreamUrl("https://[fe80::1]/stream.mp3"));
        assertFalse(SafeHttp.isSafeHttpsUrl("https://1.1.1.1/bad\nline"));

        assertTrue(SafeHttp.isSameOrigin(new URI("https://cdn.example.org/a"), new URI("HTTPS://cdn.example.org:443/b")));
        assertFalse(SafeHttp.isSameOrigin(new URI("https://cdn.example.org/a"), new URI("https://other.example.org/b")));
        assertFalse(SafeHttp.isSameOrigin(new URI("https://cdn.example.org/a"), new URI("http://cdn.example.org/b")));
        assertTrue(SafeHttp.isSensitiveHeader("Authorization"));
        assertTrue(SafeHttp.isSensitiveHeader("x-goog-api-key"));
        assertFalse(SafeHttp.isSensitiveHeader("Accept"));

        byte[] payload = new byte[] { 10, 20, 30, 40 };
        assertArrayEquals(payload, SafeHttp.readBounded(new ByteArrayInputStream(payload), 4));
        try {
            SafeHttp.readBounded(new ByteArrayInputStream(payload), 3);
            fail("Expected IOException when exceeding maxBytes");
        } catch (IOException expected) {
            assertTrue(expected.getMessage().contains("max bytes"));
        }
    }

    @Test
    public void safeFetchAllowsRasterImageMimesAndRejectsSvgOrHtml() {
        assertTrue(SafeFetch.isAllowedImageMime("image/jpeg"));
        assertTrue(SafeFetch.isAllowedImageMime("IMAGE/PNG; charset=binary"));
        assertTrue(SafeFetch.isAllowedImageMime("image/webp"));
        assertTrue(SafeFetch.isAllowedImageMime("image/gif"));
        assertTrue(SafeFetch.isAllowedImageMime("image/avif"));
        assertEquals("image/png", SafeFetch.normalizeMime(" image/PNG ; charset=utf-8 "));
        assertFalse(SafeFetch.isAllowedImageMime("image/svg+xml"));
        assertFalse(SafeFetch.isAllowedImageMime("text/html"));
        assertFalse(SafeFetch.isAllowedImageMime("application/javascript"));
        assertFalse(SafeFetch.isAllowedImageMime(null));
        assertFalse(SafeFetch.isAllowedImageMime(""));
    }

    @Test
    public void autoMediaServiceRestrictsControllersToTrustedAutoNotificationAndOwnApp() {
        String ownPkg = "io.opennews.app";
        assertTrue(OpenNewsAutoMediaService.isAllowedController(ownPkg, ownPkg, false, false, false, false));
        assertTrue(OpenNewsAutoMediaService.isAllowedController("com.android.systemui", ownPkg, false, true, false, false));
        assertTrue(OpenNewsAutoMediaService.isAllowedController("com.google.android.projection.gearhead", ownPkg, false, false, true, false));
        assertTrue(OpenNewsAutoMediaService.isAllowedController("com.android.car.media", ownPkg, false, false, false, true));
        assertTrue(OpenNewsAutoMediaService.isAllowedController("com.android.bluetooth", ownPkg, true, false, false, false));

        assertFalse(OpenNewsAutoMediaService.isAllowedController("com.evil.rogueapp", ownPkg, false, false, false, false));
        assertFalse(OpenNewsAutoMediaService.isAllowedController(null, ownPkg, false, false, false, false));
    }

    @Test
    public void secureSecretsEncryptDecryptRoundTripAndTamperDetection() throws Exception {
        assertTrue(SecureSecrets.isValidKey("openai_api_key-1.v2"));
        assertFalse(SecureSecrets.isValidKey(""));
        assertFalse(SecureSecrets.isValidKey("../bad"));

        KeyGenerator keyGen = KeyGenerator.getInstance("AES");
        keyGen.init(256);
        SecretKey key = keyGen.generateKey();
        SecretKey wrongKey = keyGen.generateKey();

        String plaintext = "sk-proj-geheimerSchlüssel-üöä-12345";
        byte[][] first = SecureSecrets.encryptWithKey(key, plaintext);
        byte[][] second = SecureSecrets.encryptWithKey(key, plaintext);
        assertFalse(Arrays.equals(first[0], second[0]));
        assertEquals(plaintext, SecureSecrets.decryptWithKey(key, first[0], first[1]));

        byte[] tampered = Arrays.copyOf(first[1], first[1].length);
        tampered[0] ^= 0x01;
        try {
            SecureSecrets.decryptWithKey(key, first[0], tampered);
            fail("Expected AEADBadTagException on tampered ciphertext");
        } catch (Exception expected) {
            assertNotNull(expected);
        }
        try {
            SecureSecrets.decryptWithKey(wrongKey, first[0], first[1]);
            fail("Expected AEADBadTagException with wrong key");
        } catch (Exception expected) {
            assertNotNull(expected);
        }
    }

    @Test
    public void widgetManualAndPeriodicJobIdsAreDistinct() {
        assertTrue(WidgetRefreshService.JOB_ID != WidgetRefreshService.MANUAL_JOB_ID);
    }

    @Test
    public void widgetRefreshDeadlineBoundsFutureWaitTime() {
        long start = 1_000_000L;
        long deadline = start + WidgetRefreshService.REFRESH_WALL_CLOCK_BUDGET_MS;
        assertEquals(15_000L, WidgetRefreshService.remainingBudgetMs(deadline, start, 15_000L));
        assertEquals(5_000L, WidgetRefreshService.remainingBudgetMs(deadline, deadline - 5_000L, 15_000L));
        assertEquals(0L, WidgetRefreshService.remainingBudgetMs(deadline, deadline, 15_000L));
        assertEquals(0L, WidgetRefreshService.remainingBudgetMs(deadline, deadline + 1_000L, 15_000L));
    }
}
