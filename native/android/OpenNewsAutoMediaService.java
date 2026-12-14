package io.opennews.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.session.CommandButton;
import androidx.media3.session.LibraryResult;
import androidx.media3.session.MediaLibraryService;
import androidx.media3.session.MediaSession;
import androidx.media3.session.SessionCommand;
import androidx.media3.session.SessionError;
import androidx.media3.session.SessionResult;

import com.google.common.collect.ImmutableList;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@OptIn(markerClass = UnstableApi.class)
public class OpenNewsAutoMediaService extends MediaLibraryService {
    static final String ROOT_ID = "root";
    static final String TAB_UPDATES = "tab_updates";
    static final String TAB_PODCASTS = "tab_podcasts";
    static final String TAB_RADIO = "tab_radio";
    static final String TAB_QUEUE = "tab_queue";
    static final String ACTION_PLAY_ALL_UPDATES = "action_play_all_updates";
    private static final String ACTION_REPLAY_15 = "io.opennews.app.AUTO_REPLAY_15";
    private static final String ACTION_FORWARD_15 = "io.opennews.app.AUTO_FORWARD_15";
    private static final String EXTRA_IS_LIVE = "io.opennews.app.EXTRA_IS_LIVE";
    static final String EXTRA_AUDIO_URL = "io.opennews.app.EXTRA_AUDIO_URL";
    private static final String KEY_CONTENT_STYLE_SUPPORTED = "android.media.browse.CONTENT_STYLE_SUPPORTED";
    private static final String KEY_CONTENT_STYLE_BROWSABLE = "android.media.browse.CONTENT_STYLE_BROWSABLE_HINT";
    private static final String KEY_CONTENT_STYLE_PLAYABLE = "android.media.browse.CONTENT_STYLE_PLAYABLE_HINT";
    private static final int CONTENT_STYLE_LIST = 1;
    private static final int CONTENT_STYLE_GRID = 2;
    private static final int MAX_CONTEXT_ENTRIES = 24;

    private static volatile OpenNewsAutoMediaService activeInstance;
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    private AutoAudioStore store;
    private ExoPlayer player;
    private MediaLibrarySession mediaSession;
    private CommandButton replay15Button;
    private CommandButton forward15Button;
    private final Map<String, List<String>> parentContextOrder = Collections.synchronizedMap(
        new LinkedHashMap<String, List<String>>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, List<String>> eldest) {
                return size() > MAX_CONTEXT_ENTRIES;
            }
        }
    );
    private volatile String activeAudioUrl = "";
    private volatile boolean activeIsLive = false;
    private volatile long activeDurationMs = 0L;
    private int consecutivePlaybackErrors = 0;

    static void notifyLibraryChanged(Context context, String parentId) {
        final OpenNewsAutoMediaService instance = activeInstance;
        if (instance != null && instance.mediaSession != null) {
            MAIN_HANDLER.post(new Runnable() {
                @Override
                public void run() {
                    if (instance.mediaSession != null) {
                        instance.mediaSession.notifyChildrenChanged(parentId, Integer.MAX_VALUE, null);
                    }
                }
            });
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        activeInstance = this;
        store = new AutoAudioStore(this);

        AudioAttributes audioAttributes = new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
            .build();

        player = new ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .setSeekBackIncrementMs(15_000L)
            .setSeekForwardIncrementMs(15_000L)
            .build();

        player.addListener(new Player.Listener() {
            @Override
            public void onIsPlayingChanged(boolean isPlaying) {
                if (!isPlaying) {
                    persistCurrentPlayback();
                }
            }

            @Override
            public void onPositionDiscontinuity(
                @NonNull Player.PositionInfo oldPosition,
                @NonNull Player.PositionInfo newPosition,
                int reason
            ) {
                boolean switchedTrack = oldPosition.mediaItemIndex != newPosition.mediaItemIndex
                    || reason == Player.DISCONTINUITY_REASON_AUTO_TRANSITION
                    || reason == Player.DISCONTINUITY_REASON_REMOVE
                    || reason == Player.DISCONTINUITY_REASON_SKIP;
                if (switchedTrack && !activeIsLive && !activeAudioUrl.isEmpty()) {
                    store.savePlaybackPosition(activeAudioUrl, Math.max(0L, oldPosition.positionMs), activeDurationMs);
                }
            }

            @Override
            public void onMediaItemTransition(@Nullable MediaItem mediaItem, int reason) {
                updateActiveTrackSnapshot(mediaItem);
                updateCustomTransportLayout(mediaItem);
                if (mediaItem != null) {
                    AutoAudioStore.EpisodeEntry ep = store.findEpisodeByMediaId(mediaItem.mediaId);
                    store.saveLastPlayed(mediaItem.mediaId, ep);
                }
            }

            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == Player.STATE_READY) {
                    consecutivePlaybackErrors = 0;
                    if (player != null) {
                        long dur = player.getDuration();
                        if (dur != C.TIME_UNSET && dur > 0L) activeDurationMs = dur;
                    }
                } else if (playbackState == Player.STATE_ENDED) {
                    if (!activeIsLive && !activeAudioUrl.isEmpty()) {
                        store.clearPlaybackPosition(activeAudioUrl);
                    }
                } else if (playbackState == Player.STATE_IDLE) {
                    persistCurrentPlayback();
                }
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                NativeDiagnostics.record(OpenNewsAutoMediaService.this, "auto_playback", error);
                consecutivePlaybackErrors++;
                if (player != null && consecutivePlaybackErrors <= 3 && player.hasNextMediaItem()) {
                    player.seekToNextMediaItem();
                    player.prepare();
                    player.play();
                } else if (player != null) {
                    persistCurrentPlayback();
                    player.stop();
                }
            }
        });

        try {
            String lang = store.getLanguage();
            replay15Button = new CommandButton.Builder(CommandButton.ICON_SKIP_BACK_15)
                .setDisplayName(AutoAudioCatalog.label(lang, "replay15"))
                .setSessionCommand(new SessionCommand(ACTION_REPLAY_15, Bundle.EMPTY))
                .setIconResId(R.drawable.ic_auto_replay_15)
                .build();

            forward15Button = new CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_15)
                .setDisplayName(AutoAudioCatalog.label(lang, "forward15"))
                .setSessionCommand(new SessionCommand(ACTION_FORWARD_15, Bundle.EMPTY))
                .setIconResId(R.drawable.ic_auto_forward_15)
                .build();

            mediaSession = new MediaLibrarySession.Builder(this, player, new LibraryCallback())
                .build();
            mediaSession.setCustomLayout(ImmutableList.of(replay15Button, forward15Button));

            AutoFeedFetcher.refreshAsync(this, false);
        } catch (Throwable error) {
            NativeDiagnostics.record(this, "auto_init", error);
            if (mediaSession == null && player != null) {
                try {
                    player.release();
                } catch (Exception ignored) {}
                player = null;
            }
        }
    }

    @Nullable
    @Override
    public MediaLibrarySession onGetSession(@NonNull MediaSession.ControllerInfo controllerInfo) {
        return mediaSession;
    }

    @Override
    public void onTaskRemoved(@Nullable Intent rootIntent) {
        if (player == null || !player.getPlayWhenReady() || player.getMediaItemCount() == 0) {
            stopSelf();
        }
    }

    @Override
    public void onDestroy() {
        persistCurrentPlayback();
        activeInstance = null;
        MAIN_HANDLER.removeCallbacksAndMessages(null);
        if (mediaSession != null) {
            mediaSession.release();
            mediaSession = null;
        }
        if (player != null) {
            player.release();
            player = null;
        }
        super.onDestroy();
    }

    private static String canonicalAudioUrl(@Nullable MediaItem item) {
        if (item == null) return "";
        Bundle extras = item.mediaMetadata.extras;
        if (extras != null) {
            String remote = extras.getString(EXTRA_AUDIO_URL, "");
            if (!remote.isEmpty()) return remote;
        }
        return item.localConfiguration != null && item.localConfiguration.uri != null
            ? item.localConfiguration.uri.toString()
            : "";
    }

    private void updateActiveTrackSnapshot(@Nullable MediaItem item) {
        if (item == null) {
            activeAudioUrl = "";
            activeIsLive = false;
            activeDurationMs = 0L;
            return;
        }
        activeIsLive = isLiveMediaItem(item);
        activeAudioUrl = canonicalAudioUrl(item);
        long dur = player != null ? player.getDuration() : C.TIME_UNSET;
        activeDurationMs = (dur != C.TIME_UNSET && dur > 0L) ? dur : 0L;
    }

    private void persistCurrentPlayback() {
        if (player == null || store == null) return;
        MediaItem current = player.getCurrentMediaItem();
        if (current != null) {
            if (isLiveMediaItem(current)) return;
            String url = canonicalAudioUrl(current);
            if (!url.isEmpty()) {
                store.savePlaybackPosition(url, player.getCurrentPosition(), player.getDuration());
                return;
            }
        }
        if (!activeIsLive && !activeAudioUrl.isEmpty()) {
            store.savePlaybackPosition(activeAudioUrl, Math.max(0L, player.getCurrentPosition()), activeDurationMs);
        }
    }

    private boolean isLiveMediaItem(@Nullable MediaItem item) {
        if (item == null) return false;
        if (item.mediaId.startsWith("radio:")) return true;
        Bundle extras = item.mediaMetadata.extras;
        return extras != null && extras.getBoolean(EXTRA_IS_LIVE, false);
    }

    private void updateCustomTransportLayout(@Nullable MediaItem item) {
        if (mediaSession == null) return;
        if (isLiveMediaItem(item)) {
            mediaSession.setCustomLayout(ImmutableList.of());
        } else {
            mediaSession.setCustomLayout(ImmutableList.of(replay15Button, forward15Button));
        }
    }

    private Uri resUri(int drawableRes) {
        return Uri.parse("android.resource://" + getPackageName() + "/" + drawableRes);
    }

    private MediaItem buildBrowsableTab(String id, String title, int iconRes, int playableStyle, int browsableStyle) {
        Bundle extras = new Bundle();
        extras.putBoolean(KEY_CONTENT_STYLE_SUPPORTED, true);
        extras.putInt(KEY_CONTENT_STYLE_PLAYABLE, playableStyle);
        extras.putInt(KEY_CONTENT_STYLE_BROWSABLE, browsableStyle);

        MediaMetadata metadata = new MediaMetadata.Builder()
            .setTitle(title)
            .setArtworkUri(resUri(iconRes))
            .setIsBrowsable(true)
            .setIsPlayable(false)
            .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_PODCASTS)
            .setExtras(extras)
            .build();

        return new MediaItem.Builder()
            .setMediaId(id)
            .setMediaMetadata(metadata)
            .build();
    }

    private MediaItem buildEpisodeItem(AutoAudioStore.EpisodeEntry ep, boolean includeUri) {
        String lang = store.getLanguage();
        String subtitle = AutoAudioCatalog.formatEpisodeSubtitle(lang, ep.feedName, ep.publishedMs, ep.durationSec);
        Bundle extras = new Bundle();
        extras.putBoolean(EXTRA_IS_LIVE, false);
        extras.putString(EXTRA_AUDIO_URL, ep.audioUrl);

        MediaMetadata.Builder meta = new MediaMetadata.Builder()
            .setTitle(ep.title)
            .setArtist(ep.feedName)
            .setSubtitle(subtitle)
            .setAlbumTitle(ep.feedName)
            .setIsBrowsable(false)
            .setIsPlayable(true)
            .setMediaType(MediaMetadata.MEDIA_TYPE_PODCAST_EPISODE)
            .setExtras(extras);

        if (SafeHttp.isSafeHttpsUrl(ep.artworkUrl)) {
            meta.setArtworkUri(Uri.parse(ep.artworkUrl));
        } else {
            meta.setArtworkUri(resUri(R.drawable.ic_auto_podcasts));
        }

        MediaItem.Builder builder = new MediaItem.Builder()
            .setMediaId(ep.mediaId)
            .setMediaMetadata(meta.build());
        if (includeUri) {
            java.io.File cached = AutoAudioCache.getCachedFile(this, ep.audioUrl);
            if (cached != null) {
                builder.setUri(Uri.fromFile(cached));
            } else if (SafeHttp.isSafeAudioStreamUrl(ep.audioUrl)) {
                builder.setUri(Uri.parse(ep.audioUrl));
            }
        }
        return builder.build();
    }

    private MediaItem buildRadioItem(AutoAudioCatalog.RadioSpec spec, boolean includeUri) {
        String lang = store.getLanguage();
        Bundle extras = new Bundle();
        extras.putBoolean(EXTRA_IS_LIVE, true);
        extras.putString(EXTRA_AUDIO_URL, spec.streamUrl);

        MediaMetadata metadata = new MediaMetadata.Builder()
            .setTitle(spec.name)
            .setArtist(AutoAudioCatalog.label(lang, "live") + " · " + spec.region)
            .setSubtitle(spec.subtitle)
            .setArtworkUri(AutoArtworkProvider.stationUri(getPackageName(), spec.id))
            .setIsBrowsable(false)
            .setIsPlayable(true)
            .setMediaType(MediaMetadata.MEDIA_TYPE_RADIO_STATION)
            .setExtras(extras)
            .build();

        MediaItem.Builder builder = new MediaItem.Builder()
            .setMediaId("radio:" + spec.id)
            .setMediaMetadata(metadata);
        if (includeUri) {
            builder.setUri(spec.streamUrl);
        }
        return builder.build();
    }

    private List<AutoAudioCatalog.RadioSpec> getOrderedRadioStations() {
        final Set<String> favs = new HashSet<>(store.getRadioFavoriteIds());
        final String lang = store.getLanguage();
        List<AutoAudioCatalog.RadioSpec> list = new ArrayList<>(AutoAudioCatalog.RADIO_STATIONS);
        Collections.sort(list, new Comparator<AutoAudioCatalog.RadioSpec>() {
            private int score(AutoAudioCatalog.RadioSpec s) {
                int p = 0;
                if (favs.contains(s.id)) p += 1000;
                if (s.language.equalsIgnoreCase(lang)) p += 200;
                if ("DE".equals(s.region) || "AT".equals(s.region) || "CH".equals(s.region)) p += 40;
                if (s.newsCategory) p += 10;
                return p;
            }

            @Override
            public int compare(AutoAudioCatalog.RadioSpec a, AutoAudioCatalog.RadioSpec b) {
                return Integer.compare(score(b), score(a));
            }
        });
        return list;
    }

    private MediaItem resolvePlayableMediaItem(String mediaId) {
        if (mediaId == null || mediaId.isEmpty()) return null;
        if (mediaId.startsWith("radio:")) {
            AutoAudioCatalog.RadioSpec spec = AutoAudioCatalog.findRadio(mediaId.substring("radio:".length()));
            return spec != null ? buildRadioItem(spec, true) : null;
        }
        AutoAudioStore.EpisodeEntry ep = store.findEpisodeByMediaId(mediaId);
        if (ep != null) {
            return buildEpisodeItem(ep, true);
        }
        return null;
    }

    static boolean isAllowedController(
        @Nullable String packageName,
        @Nullable String ownPackageName,
        boolean isTrusted,
        boolean isMediaNotification,
        boolean isAutoCompanion,
        boolean isAutomotive
    ) {
        if (isMediaNotification || isAutoCompanion || isAutomotive || isTrusted) {
            return true;
        }
        return ownPackageName != null && !ownPackageName.isEmpty() && ownPackageName.equals(packageName);
    }

    private final class LibraryCallback implements MediaLibrarySession.Callback {
        @Override
        @NonNull
        public MediaSession.ConnectionResult onConnect(
            @NonNull MediaSession session,
            @NonNull MediaSession.ControllerInfo controller
        ) {
            boolean isAutoCompanion = session.isAutoCompanionController(controller);
            boolean isAutomotive = session.isAutomotiveController(controller);
            boolean allowed = isAllowedController(
                controller.getPackageName(),
                getPackageName(),
                controller.isTrusted(),
                session.isMediaNotificationController(controller),
                isAutoCompanion,
                isAutomotive
            );
            if (!allowed) {
                return MediaSession.ConnectionResult.reject();
            }
            if (isAutoCompanion || isAutomotive) {
                store.markAutoConnected();
            }
            MediaSession.ConnectionResult base = MediaLibrarySession.Callback.super.onConnect(session, controller);
            SessionCommand replayCmd = new SessionCommand(ACTION_REPLAY_15, Bundle.EMPTY);
            SessionCommand forwardCmd = new SessionCommand(ACTION_FORWARD_15, Bundle.EMPTY);
            ExoPlayer activePlayer = player;
            boolean isLive = activePlayer != null && isLiveMediaItem(activePlayer.getCurrentMediaItem());
            return new MediaSession.ConnectionResult.AcceptedResultBuilder(session)
                .setAvailableSessionCommands(
                    base.availableSessionCommands.buildUpon()
                        .add(replayCmd)
                        .add(forwardCmd)
                        .build()
                )
                .setAvailablePlayerCommands(base.availablePlayerCommands)
                .setCustomLayout(isLive
                    ? ImmutableList.of()
                    : ImmutableList.of(replay15Button, forward15Button))
                .build();
        }

        @Override
        @NonNull
        public ListenableFuture<SessionResult> onCustomCommand(
            @NonNull MediaSession session,
            @NonNull MediaSession.ControllerInfo controller,
            @NonNull SessionCommand customCommand,
            @NonNull Bundle args
        ) {
            ExoPlayer activePlayer = player;
            if (ACTION_REPLAY_15.equals(customCommand.customAction)) {
                if (activePlayer != null && !isLiveMediaItem(activePlayer.getCurrentMediaItem())) {
                    activePlayer.seekBack();
                }
                return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_SUCCESS));
            }
            if (ACTION_FORWARD_15.equals(customCommand.customAction)) {
                if (activePlayer != null && !isLiveMediaItem(activePlayer.getCurrentMediaItem())) {
                    activePlayer.seekForward();
                }
                return Futures.immediateFuture(new SessionResult(SessionResult.RESULT_SUCCESS));
            }
            return MediaLibrarySession.Callback.super.onCustomCommand(session, controller, customCommand, args);
        }

        @Override
        @NonNull
        public ListenableFuture<LibraryResult<MediaItem>> onGetLibraryRoot(
            @NonNull MediaLibrarySession session,
            @NonNull MediaSession.ControllerInfo browser,
            @Nullable LibraryParams params
        ) {
            Bundle extras = new Bundle();
            extras.putBoolean(KEY_CONTENT_STYLE_SUPPORTED, true);
            extras.putInt(KEY_CONTENT_STYLE_BROWSABLE, CONTENT_STYLE_LIST);
            extras.putInt(KEY_CONTENT_STYLE_PLAYABLE, CONTENT_STYLE_LIST);

            MediaMetadata rootMeta = new MediaMetadata.Builder()
                .setTitle("OpenNews")
                .setIsBrowsable(true)
                .setIsPlayable(false)
                .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_MIXED)
                .setExtras(extras)
                .build();

            MediaItem root = new MediaItem.Builder()
                .setMediaId(ROOT_ID)
                .setMediaMetadata(rootMeta)
                .build();
            return Futures.immediateFuture(LibraryResult.ofItem(root, params));
        }

        @Override
        @NonNull
        public ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> onGetChildren(
            @NonNull MediaLibrarySession session,
            @NonNull MediaSession.ControllerInfo browser,
            @NonNull String parentId,
            int page,
            int pageSize,
            @Nullable LibraryParams params
        ) {
            String lang = store.getLanguage();
            List<MediaItem> children = new ArrayList<>();

            if (ROOT_ID.equals(parentId)) {
                children.add(buildBrowsableTab(
                    TAB_UPDATES,
                    AutoAudioCatalog.label(lang, "updates"),
                    R.drawable.ic_auto_updates,
                    CONTENT_STYLE_LIST,
                    CONTENT_STYLE_LIST
                ));
                children.add(buildBrowsableTab(
                    TAB_PODCASTS,
                    AutoAudioCatalog.label(lang, "podcasts"),
                    R.drawable.ic_auto_podcasts,
                    CONTENT_STYLE_LIST,
                    CONTENT_STYLE_GRID
                ));
                if (store.isShowLiveRadio()) {
                    children.add(buildBrowsableTab(
                        TAB_RADIO,
                        AutoAudioCatalog.label(lang, "radio"),
                        R.drawable.ic_auto_radio,
                        CONTENT_STYLE_LIST,
                        CONTENT_STYLE_LIST
                    ));
                }
                children.add(buildBrowsableTab(
                    TAB_QUEUE,
                    AutoAudioCatalog.label(lang, "queue"),
                    R.drawable.ic_auto_queue,
                    CONTENT_STYLE_LIST,
                    CONTENT_STYLE_LIST
                ));
                return Futures.immediateFuture(LibraryResult.ofItemList(children, params));
            }

            if (TAB_UPDATES.equals(parentId)) {
                List<AutoAudioStore.EpisodeEntry> updates = store.getRecentUpdateEpisodes();
                AutoFeedFetcher.refreshAsync(OpenNewsAutoMediaService.this, updates.isEmpty());
                if (updates.isEmpty()) {
                    // Cold-start fallback: surface queued news episodes synced from the main app immediately.
                    List<AutoAudioStore.EpisodeEntry> fallback = new ArrayList<>();
                    for (AutoAudioStore.EpisodeEntry queued : store.getQueueEpisodes()) {
                        if (queued.newsUpdate || AutoAudioCatalog.isNewsUpdateFeed(queued.feedId, queued.feedName, queued.audioUrl)) {
                            fallback.add(queued);
                        }
                    }
                    updates = fallback;
                }
                if (!updates.isEmpty()) {
                    MediaMetadata playAllMeta = new MediaMetadata.Builder()
                        .setTitle(AutoAudioCatalog.label(lang, "playAllTitle"))
                        .setSubtitle(AutoAudioCatalog.label(lang, "playAllSub"))
                        .setArtworkUri(resUri(R.drawable.ic_auto_play_all))
                        .setIsBrowsable(false)
                        .setIsPlayable(true)
                        .setMediaType(MediaMetadata.MEDIA_TYPE_PLAYLIST)
                        .build();
                    children.add(new MediaItem.Builder()
                        .setMediaId(ACTION_PLAY_ALL_UPDATES)
                        .setMediaMetadata(playAllMeta)
                        .build());

                    List<String> order = new ArrayList<>();
                    for (AutoAudioStore.EpisodeEntry ep : updates) {
                        children.add(buildEpisodeItem(ep, false));
                        order.add(ep.mediaId);
                    }
                    parentContextOrder.put(TAB_UPDATES, order);
                }
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            if (TAB_PODCASTS.equals(parentId)) {
                AutoFeedFetcher.refreshAsync(OpenNewsAutoMediaService.this, false);
                List<AutoAudioStore.FeedEntry> feeds = store.getActiveFeeds();
                for (AutoAudioStore.FeedEntry feed : feeds) {
                    Bundle extras = new Bundle();
                    extras.putBoolean(KEY_CONTENT_STYLE_SUPPORTED, true);
                    extras.putInt(KEY_CONTENT_STYLE_PLAYABLE, CONTENT_STYLE_LIST);
                    MediaMetadata meta = new MediaMetadata.Builder()
                        .setTitle(feed.name)
                        .setSubtitle(feed.language != null ? feed.language.toUpperCase(java.util.Locale.ROOT) : "")
                        .setArtworkUri(resUri(R.drawable.ic_auto_podcasts))
                        .setIsBrowsable(true)
                        .setIsPlayable(false)
                        .setMediaType(MediaMetadata.MEDIA_TYPE_FOLDER_PODCASTS)
                        .setExtras(extras)
                        .build();
                    children.add(new MediaItem.Builder()
                        .setMediaId("podcast:" + feed.id)
                        .setMediaMetadata(meta)
                        .build());
                }
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            if (parentId.startsWith("podcast:")) {
                String feedId = parentId.substring("podcast:".length());
                List<AutoAudioStore.EpisodeEntry> eps = store.getCachedFeedEpisodes(feedId);
                if (eps.isEmpty()) {
                    for (AutoAudioStore.FeedEntry f : store.getActiveFeeds()) {
                        if (f.id.equals(feedId)) {
                            AutoFeedFetcher.refreshSingleFeedAsync(OpenNewsAutoMediaService.this, f);
                            break;
                        }
                    }
                }
                List<String> order = new ArrayList<>();
                for (AutoAudioStore.EpisodeEntry ep : eps) {
                    children.add(buildEpisodeItem(ep, false));
                    order.add(ep.mediaId);
                }
                parentContextOrder.put(parentId, order);
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            if (TAB_RADIO.equals(parentId)) {
                Set<String> favs = new HashSet<>(store.getRadioFavoriteIds());
                List<AutoAudioCatalog.RadioSpec> ordered = getOrderedRadioStations();
                for (AutoAudioCatalog.RadioSpec spec : ordered) {
                    if (favs.contains(spec.id)) {
                        children.add(buildRadioItem(spec, false));
                    }
                }
                children.add(buildBrowsableTab(
                    "radio_group:news",
                    AutoAudioCatalog.label(lang, "radioNews"),
                    R.drawable.ic_auto_radio,
                    CONTENT_STYLE_LIST,
                    CONTENT_STYLE_LIST
                ));
                children.add(buildBrowsableTab(
                    "radio_group:music",
                    AutoAudioCatalog.label(lang, "radioMusic"),
                    R.drawable.ic_auto_radio,
                    CONTENT_STYLE_LIST,
                    CONTENT_STYLE_LIST
                ));
                int quickCount = 0;
                for (AutoAudioCatalog.RadioSpec spec : ordered) {
                    if (favs.contains(spec.id)) continue;
                    children.add(buildRadioItem(spec, false));
                    quickCount++;
                    if (quickCount >= 16) break;
                }
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            if (parentId.startsWith("radio_group:")) {
                String group = parentId.substring("radio_group:".length());
                boolean wantMusic = "music".equals(group);
                for (AutoAudioCatalog.RadioSpec spec : getOrderedRadioStations()) {
                    if (spec.musicCategory == wantMusic) {
                        children.add(buildRadioItem(spec, false));
                    }
                }
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            if (TAB_QUEUE.equals(parentId)) {
                List<AutoAudioStore.EpisodeEntry> queue = store.getQueueEpisodes();
                List<String> order = new ArrayList<>();
                for (AutoAudioStore.EpisodeEntry ep : queue) {
                    children.add(buildEpisodeItem(ep, false));
                    order.add(ep.mediaId);
                }
                if (order.isEmpty()) {
                    AutoAudioStore.EpisodeEntry last = store.getLastPlayedEpisode();
                    if (last != null) {
                        children.add(buildEpisodeItem(last, false));
                        order.add(last.mediaId);
                    }
                }
                parentContextOrder.put(TAB_QUEUE, order);
                return Futures.immediateFuture(LibraryResult.ofItemList(paginate(children, page, pageSize), params));
            }

            return Futures.immediateFuture(LibraryResult.ofError(SessionError.ERROR_BAD_VALUE));
        }

        @Override
        @NonNull
        public ListenableFuture<LibraryResult<MediaItem>> onGetItem(
            @NonNull MediaLibrarySession session,
            @NonNull MediaSession.ControllerInfo browser,
            @NonNull String mediaId
        ) {
            MediaItem item = resolvePlayableMediaItem(mediaId);
            if (item != null) {
                return Futures.immediateFuture(LibraryResult.ofItem(item, null));
            }
            return Futures.immediateFuture(LibraryResult.ofError(SessionError.ERROR_BAD_VALUE));
        }

        @Override
        @NonNull
        public ListenableFuture<List<MediaItem>> onAddMediaItems(
            @NonNull MediaSession session,
            @NonNull MediaSession.ControllerInfo controller,
            @NonNull List<MediaItem> mediaItems
        ) {
            List<MediaItem> resolved = resolveRequestedItems(mediaItems);
            return Futures.immediateFuture(resolved);
        }

        @Override
        @NonNull
        public ListenableFuture<MediaSession.MediaItemsWithStartPosition> onSetMediaItems(
            @NonNull MediaSession session,
            @NonNull MediaSession.ControllerInfo controller,
            @NonNull List<MediaItem> mediaItems,
            int startIndex,
            long startPositionMs
        ) {
            List<MediaItem> resolved = resolveRequestedItems(mediaItems);
            if (resolved.isEmpty()) {
                return Futures.immediateFuture(
                    new MediaSession.MediaItemsWithStartPosition(resolved, C.INDEX_UNSET, C.TIME_UNSET)
                );
            }
            int safeIndex = (startIndex >= 0 && startIndex < resolved.size()) ? startIndex : 0;
            MediaItem first = resolved.get(safeIndex);
            long resumePos = startPositionMs;
            if (resumePos == C.TIME_UNSET && !isLiveMediaItem(first)) {
                String audioUrl = canonicalAudioUrl(first);
                if (!audioUrl.isEmpty()) resumePos = store.getPlaybackPositionMs(audioUrl);
            }
            updateCustomTransportLayout(first);
            return Futures.immediateFuture(
                new MediaSession.MediaItemsWithStartPosition(resolved, safeIndex, resumePos)
            );
        }

        @Override
        @NonNull
        public ListenableFuture<MediaSession.MediaItemsWithStartPosition> onPlaybackResumption(
            @NonNull MediaSession session,
            @NonNull MediaSession.ControllerInfo controller
        ) {
            String lastId = store.getLastPlayedMediaId();
            MediaItem item = resolvePlayableMediaItem(lastId);
            if (item == null) {
                List<AutoAudioStore.EpisodeEntry> updates = store.getRecentUpdateEpisodes();
                if (!updates.isEmpty()) {
                    item = buildEpisodeItem(updates.get(0), true);
                } else if (!AutoAudioCatalog.RADIO_STATIONS.isEmpty()) {
                    item = buildRadioItem(AutoAudioCatalog.RADIO_STATIONS.get(0), true);
                }
            }
            if (item == null) {
                return Futures.immediateFuture(
                    new MediaSession.MediaItemsWithStartPosition(Collections.<MediaItem>emptyList(), 0, 0L)
                );
            }
            String firstUrl = canonicalAudioUrl(item);
            long pos = (!isLiveMediaItem(item) && !firstUrl.isEmpty())
                ? store.getPlaybackPositionMs(firstUrl)
                : 0L;
            updateCustomTransportLayout(item);
            return Futures.immediateFuture(
                new MediaSession.MediaItemsWithStartPosition(Collections.singletonList(item), 0, pos)
            );
        }

        @Override
        @NonNull
        public ListenableFuture<LibraryResult<Void>> onSearch(
            @NonNull MediaLibrarySession session,
            @NonNull MediaSession.ControllerInfo browser,
            @NonNull String query,
            @Nullable LibraryParams params
        ) {
            List<MediaItem> matches = performSearch(query);
            session.notifySearchResultChanged(browser, query, matches.size(), params);
            return Futures.immediateFuture(LibraryResult.ofVoid());
        }

        @Override
        @NonNull
        public ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> onGetSearchResult(
            @NonNull MediaLibrarySession session,
            @NonNull MediaSession.ControllerInfo browser,
            @NonNull String query,
            int page,
            int pageSize,
            @Nullable LibraryParams params
        ) {
            List<MediaItem> matches = performSearch(query);
            return Futures.immediateFuture(LibraryResult.ofItemList(paginate(matches, page, pageSize), params));
        }
    }

    private List<MediaItem> resolveRequestedItems(List<MediaItem> requested) {
        List<MediaItem> result = new ArrayList<>();
        if (requested == null || requested.isEmpty()) return result;

        if (requested.size() == 1) {
            String id = requested.get(0).mediaId;
            if (ACTION_PLAY_ALL_UPDATES.equals(id)) {
                List<AutoAudioStore.EpisodeEntry> playlist = store.getPlayAllUpdatesPlaylist();
                if (playlist.isEmpty()) {
                    playlist = store.getRecentUpdateEpisodes();
                }
                for (AutoAudioStore.EpisodeEntry ep : playlist) {
                    result.add(buildEpisodeItem(ep, true));
                }
                return result;
            }
            MediaItem single = resolvePlayableMediaItem(id);
            if (single != null) {
                result.add(single);
                if (!isLiveMediaItem(single) && store.isAutoplayQueue()) {
                    appendContextFollowers(id, result);
                }
            }
            return result;
        }

        for (MediaItem req : requested) {
            MediaItem item = resolvePlayableMediaItem(req.mediaId);
            if (item != null) result.add(item);
        }
        return result;
    }

    private void appendContextFollowers(String startedMediaId, List<MediaItem> target) {
        List<List<String>> snapshot;
        synchronized (parentContextOrder) {
            snapshot = new ArrayList<>(parentContextOrder.values());
        }
        // Iterate from most-recently-accessed context backwards so the active folder wins deterministically.
        for (int c = snapshot.size() - 1; c >= 0; c--) {
            List<String> order = snapshot.get(c);
            int idx = order.indexOf(startedMediaId);
            if (idx >= 0) {
                int added = 0;
                for (int i = idx + 1; i < order.size() && added < 10; i++) {
                    MediaItem next = resolvePlayableMediaItem(order.get(i));
                    if (next != null) {
                        target.add(next);
                        added++;
                    }
                }
                return;
            }
        }
    }

    private List<MediaItem> performSearch(String rawQuery) {
        String normalized = AutoAudioCatalog.normalizeSearch(rawQuery);
        List<MediaItem> results = new ArrayList<>();
        if (normalized.isEmpty()) return results;
        String[] tokens = normalized.split("\\s+");

        // 1. News Update episodes, podcasts & queue episodes matching query
        List<AutoAudioStore.EpisodeEntry> allEps = new ArrayList<>(store.getRecentUpdateEpisodes());
        for (List<AutoAudioStore.EpisodeEntry> feedEps : store.getCachedEpisodesByFeed().values()) {
            for (AutoAudioStore.EpisodeEntry ep : feedEps) {
                if (!ep.newsUpdate) allEps.add(ep);
            }
        }
        allEps.addAll(store.getQueueEpisodes());
        if (allEps.isEmpty()) {
            AutoFeedFetcher.refreshAsync(OpenNewsAutoMediaService.this, true);
        }
        Set<String> seenIds = new HashSet<>();
        for (AutoAudioStore.EpisodeEntry ep : allEps) {
            String hay = AutoAudioCatalog.normalizeSearch(ep.feedName + " " + ep.title + " " + ep.summary);
            if (matchesAllTokens(hay, tokens) && seenIds.add(ep.mediaId)) {
                results.add(buildEpisodeItem(ep, false));
                if (results.size() >= 15) break;
            }
        }

        // 2. Live Radio stations matching query
        for (AutoAudioCatalog.RadioSpec spec : getOrderedRadioStations()) {
            String hay = AutoAudioCatalog.normalizeSearch(spec.name + " " + spec.shortCode + " " + spec.keywords + " " + spec.subtitle);
            if (matchesAllTokens(hay, tokens)) {
                results.add(buildRadioItem(spec, false));
            }
        }
        return results;
    }

    private static boolean matchesAllTokens(String haystack, String[] tokens) {
        for (String token : tokens) {
            if (!token.isEmpty() && !haystack.contains(token)) return false;
        }
        return true;
    }

    private static ImmutableList<MediaItem> paginate(List<MediaItem> list, int page, int pageSize) {
        if (list.isEmpty()) return ImmutableList.of();
        if (pageSize <= 0 || page < 0) return ImmutableList.copyOf(list);
        int from = Math.min(list.size(), page * pageSize);
        int to = Math.min(list.size(), from + pageSize);
        return ImmutableList.copyOf(list.subList(from, to));
    }
}
