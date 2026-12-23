package com.hoffman.arcade;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import java.util.Locale;

/** The tablet's own voice. WebView has no speechSynthesis, so assets/speech.js builds one on top of this. */
final class Speech {

    private final Context context;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;                 // all of this is touched on the main thread only
    private boolean ready, failed, shut;
    private Runnable waiting;                 // the last thing asked for while the voice was still starting

    Speech(Context context, WebView web) {
        this.context = context.getApplicationContext();
        this.web = web;
    }

    /** Starts the voice engine the first time a game speaks; most never do. */
    private void start() {
        if (tts != null || shut) return;
        tts = new TextToSpeech(context, status -> main.post(() -> {
            if (shut) return;
            ready = status == TextToSpeech.SUCCESS;
            failed = !ready;
            if (ready) {
                tts.setLanguage(Locale.US);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { tell("start", id); }
                    @Override public void onDone(String id) { tell("end", id); }
                    @Override public void onStop(String id, boolean interrupted) { tell("end", id); }
                    @Override public void onError(String id) { tell("error", id); }
                    @Override public void onError(String id, int code) { tell("error", id); }
                });
            }
            Runnable next = waiting;
            waiting = null;
            if (next != null) next.run();
        }));
    }

    @JavascriptInterface
    public void speak(String text, float rate, float pitch, String id) {
        main.post(() -> say(text, rate, pitch, id));
    }

    @JavascriptInterface
    public void stop() {
        main.post(() -> {
            waiting = null;
            if (ready && !shut) tts.stop();
        });
    }

    private void say(String text, float rate, float pitch, String id) {
        if (shut) return;
        start();
        if (failed) {
            tell("error", id);
            return;
        }
        if (!ready) {
            waiting = () -> say(text, rate, pitch, id);
            return;
        }
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) tell("error", id);
    }

    private void tell(String what, String id) {
        main.post(() -> {
            if (!shut) web.evaluateJavascript("window.__speech && __speech('" + what + "'," + Integer.parseInt(id) + ")", null);
        });
    }

    void shutdown() {
        shut = true;
        waiting = null;
        if (tts != null) tts.shutdown();
    }
}
