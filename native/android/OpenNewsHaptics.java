package io.opennews.app;

import android.app.Activity;
import android.os.Build;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Native Android haptic feedback bridge for OpenNews.
 * Uses Android's View.performHapticFeedback with HapticFeedbackConstants so system
 * touch-feedback settings are honored automatically without requiring VIBRATE permission.
 */
@CapacitorPlugin(name = "OpenNewsHaptics")
public class OpenNewsHaptics extends Plugin {
    @PluginMethod
    public void trigger(PluginCall call) {
        String style = call.getString("style", "selection");
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.resolve();
            return;
        }
        int feedbackConstant = resolveConstant(style);
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) {
                call.resolve();
                return;
            }
            WebView webView = getBridge() == null ? null : getBridge().getWebView();
            View target = webView != null ? webView : activity.getWindow().getDecorView();
            if (target != null) {
                target.performHapticFeedback(feedbackConstant);
            }
            call.resolve();
        });
    }

    static int resolveConstant(String style) {
        if (style == null) return HapticFeedbackConstants.CLOCK_TICK;
        switch (style) {
            case "toggle":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    return HapticFeedbackConstants.CONTEXT_CLICK;
                }
                return HapticFeedbackConstants.VIRTUAL_KEY;
            case "impact":
                return HapticFeedbackConstants.VIRTUAL_KEY;
            case "success":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    return HapticFeedbackConstants.CONFIRM;
                }
                return HapticFeedbackConstants.VIRTUAL_KEY;
            case "warning":
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    return HapticFeedbackConstants.REJECT;
                }
                return HapticFeedbackConstants.LONG_PRESS;
            case "selection":
            default:
                return HapticFeedbackConstants.CLOCK_TICK;
        }
    }
}
