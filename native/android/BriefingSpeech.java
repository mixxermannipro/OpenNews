package io.opennews.app;

import android.app.Activity;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

@CapacitorPlugin(name = "BriefingSpeech")
public class BriefingSpeech extends Plugin {
    private TextToSpeech engine;
    private boolean ready;
    private PluginCall pending;
    private String pendingText;
    private float pendingRate = 1.0f;
    private Locale pendingLocale = Locale.GERMANY;
    private boolean paused;
    private int position;
    private int utteranceStart;
    private int sequence;
    private String utteranceId;

    private void runOnActiveUiThread(Runnable task) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        activity.runOnUiThread(task);
    }

    static int clampPosition(int position, int textLength) {
        return Math.max(0, Math.min(position, Math.max(0, textLength)));
    }

    static float clampSpeechRate(float rate) {
        if (Float.isNaN(rate)) return 1.0f;
        return Math.max(0.5f, Math.min(2.0f, rate));
    }

    private static Locale resolveLocale(String code) {
        if (code == null || code.isBlank()) return Locale.getDefault();
        switch (code.trim().toLowerCase(Locale.ROOT)) {
            case "de": return Locale.GERMANY;
            case "en": return Locale.US;
            case "fr": return Locale.FRANCE;
            case "es": return new Locale("es", "ES");
            case "it": return Locale.ITALY;
            case "pt": return new Locale("pt", "PT");
            default: return Locale.forLanguageTag(code.trim());
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text.isBlank() || text.length() > TextToSpeech.getMaxSpeechInputLength()) {
            call.reject("Ungültiger Vorlesetext.");
            return;
        }
        Locale requestedLocale = resolveLocale(call.getString("language", ""));
        float requestedRate = clampSpeechRate(call.getFloat("rate", 1.0f));
        runOnActiveUiThread(() -> {
            stopPending();
            pending = call;
            pendingText = text;
            pendingRate = requestedRate;
            pendingLocale = requestedLocale;
            if (ready) {
                engine.setLanguage(pendingLocale);
                engine.setSpeechRate(pendingRate);
                startSpeech();
            } else if (engine == null) {
                engine = new TextToSpeech(getContext(), status -> runOnActiveUiThread(() -> {
                    if (engine == null) return;
                    int langResult = status == TextToSpeech.SUCCESS ? engine.setLanguage(pendingLocale) : TextToSpeech.LANG_NOT_SUPPORTED;
                    if (status == TextToSpeech.SUCCESS) engine.setSpeechRate(pendingRate);
                    if (status != TextToSpeech.SUCCESS || (langResult < 0 && engine.setLanguage(Locale.getDefault()) < 0)) {
                        if (pending != null) pending.reject("Systemstimme nicht verfügbar.");
                        pending = null;
                        engine.shutdown();
                        engine = null;
                        return;
                    }
                    ready = true;
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) {}
                        @Override public void onRangeStart(String id, int start, int end, int frame) {
                            runOnActiveUiThread(() -> {
                                if (id.equals(utteranceId)) position = utteranceStart + start;
                            });
                        }
                        @Override public void onDone(String id) { finish(id, false); }
                        @Override public void onError(String id) { finish(id, true); }
                    });
                    startSpeech();
                }));
            }
        });
    }

    private void startSpeech() {
        if (pending == null || paused || !ready || engine == null || pendingText == null) return;
        // OEM engines can report positions outside [0, length]; clamping
        // prevents StringIndexOutOfBoundsException on the main thread.
        position = clampPosition(position, pendingText.length());
        if (position >= pendingText.length()) {
            pending.resolve();
            pending = null;
            return;
        }
        utteranceStart = position;
        utteranceId = "briefing-" + (++sequence);
        if (engine.speak(pendingText.substring(position), TextToSpeech.QUEUE_FLUSH, null, utteranceId) == TextToSpeech.ERROR) {
            pending.reject("Vorlesen konnte nicht gestartet werden.");
            pending = null;
        }
    }

    private void finish(String id, boolean failed) {
        runOnActiveUiThread(() -> {
            if (pending == null || !id.equals(utteranceId)) return;
            if (failed) pending.reject("Wiedergabe fehlgeschlagen.");
            else pending.resolve();
            pending = null;
        });
    }

    private void stopPending() {
        utteranceId = null;
        position = 0;
        paused = false;
        if (engine != null) engine.stop();
        if (pending != null) pending.resolve();
        pending = null;
    }

    @PluginMethod
    public void stop(PluginCall call) {
        runOnActiveUiThread(() -> {
            stopPending();
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        runOnActiveUiThread(() -> {
            if (pending == null) {
                call.reject("Keine laufende Wiedergabe.");
                return;
            }
            paused = true;
            utteranceId = null;
            if (ready && engine != null) engine.stop();
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        runOnActiveUiThread(() -> {
            if (paused) {
                paused = false;
                startSpeech();
            }
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        stopPending();
        if (engine != null) engine.shutdown();
        engine = null;
        ready = false;
    }
}
