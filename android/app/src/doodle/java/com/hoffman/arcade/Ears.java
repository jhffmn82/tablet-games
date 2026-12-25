package com.hoffman.arcade;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognitionSupport;
import android.speech.RecognitionSupportCallback;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Hears one guess at a time, with the tablet's own speech recognition and no internet. Since Android 13 an app can ask
 * whether the English for that is on the tablet, and have it fetched; before that it can only try.
 *
 * The page calls window.AndroidEars and hears back through window.__ears({ e: ... }); js/voice.js is the other half.
 */
final class Ears {

    private static final String ENGLISH = "en-US";

    private final Activity activity;
    private final WebView web;
    private final Needs needs;
    private final Handler main = new Handler(Looper.getMainLooper());

    private SpeechRecognizer ears;      // the one listening now
    private SpeechRecognizer asking;    // the one asked what it can do
    private SpeechRecognizer getter;    // the one that can fetch its English
    private long getting;               // until when that may be under way
    private final Runnable again = this::check0;
    private Runnable quiet;             // for when it says nothing for too long
    private boolean ready;              // it has begun to listen
    private float low, high;            // the quietest and loudest it has been
    private String sofar;               // what it has heard up to now
    private Runnable waiting;           // what to do once the microphone question is answered
    private boolean onTablet = true;    // use the recognizer that never needs internet, while it works
    private boolean asleep;             // that one doesn't answer at all
    private boolean shut;

    @SuppressLint({"AddJavascriptInterface", "JavascriptInterface"})
    Ears(Activity activity, WebView web, Needs needs) {
        this.activity = activity;
        this.needs = needs;
        this.web = web;
        web.addJavascriptInterface(new Page(), "AndroidEars");
    }

    /** What the page can call. These arrive on another thread. */
    private final class Page {
        @JavascriptInterface public void check() { main.post(Ears.this::check0); }
        @JavascriptInterface public void get() { main.post(Ears.this::get0); }
        @JavascriptInterface public void listen(String words) { main.post(() -> whenAllowed(() -> listen0(words))); }
        @JavascriptInterface public void stop() { main.post(Ears.this::stop0); }
    }

    // ---- Is its English here?

    private boolean hasLocal() {
        return Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(activity);
    }

    /** A tablet can have two recognizers: one that never needs internet, and its usual one, which may have English to use offline too. */
    private SpeechRecognizer make(boolean local) {
        return local ? SpeechRecognizer.createOnDeviceSpeechRecognizer(activity) : SpeechRecognizer.createSpeechRecognizer(activity);
    }

    private void check0() {
        if (shut) return;
        if (!hasLocal() && !SpeechRecognizer.isRecognitionAvailable(activity)) {
            state("none");
        } else if (Build.VERSION.SDK_INT < 33) {
            onTablet = hasLocal();
            state("unsure");
        } else {
            ask(hasLocal());
        }
    }

    private void ask(boolean local) {
        if (asking != null && asking != getter) asking.destroy();
        final SpeechRecognizer r = asking = make(local);
        final RecognitionSupportCallback answer = new RecognitionSupportCallback() {
            private boolean done;

            @Override public void onSupportResult(RecognitionSupport s) {
                if (done || shut || asking != r) return;
                done = true;
                if (local) asleep = false;
                Log.i("Ears", (local ? "on the tablet: " : "the usual one: ") + s);
                if (english(s.getInstalledOnDeviceLanguages())) {
                    onTablet = local;
                    getter = null;
                    state("ready");
                } else if (english(s.getSupportedOnDeviceLanguages()) || english(s.getPendingOnDeviceLanguages())) {
                    onTablet = local;
                    getter = r;
                    toGet(english(s.getPendingOnDeviceLanguages()));
                } else {
                    other();
                }
            }
            @Override public void onError(int error) {
                if (done || shut || asking != r) return;
                done = true;
                Log.w("Ears", (local ? "on the tablet: " : "the usual one: ") + "can't say what it knows, " + error);
                if (local && error == 0) asleep = true;
                if (getter != null) toGet(false);          // it did say, a moment ago
                else other();
            }
            private void other() {
                if (local && SpeechRecognizer.isRecognitionAvailable(activity)) {
                    ask(false);
                } else {
                    onTablet = hasLocal() && !asleep;
                    state("unsure");        // neither says: trying it will tell
                }
            }
        };
        r.checkRecognitionSupport(intent(null), activity.getMainExecutor(), answer);
        main.postDelayed(() -> answer.onError(0), 8000);        // some never answer
    }

    /** Its English has to be fetched first. Android asks about that itself, so it only happens when the page says so. */
    private void toGet(boolean coming) {
        if (!online()) {
            state("wifi");
        } else if (coming || SystemClock.elapsedRealtime() < getting) {
            state("loading");
            main.removeCallbacks(again);
            main.postDelayed(again, 5000);      // until it's here
        } else {
            state("get");
        }
    }

    private void get0() {
        if (shut || getter == null || Build.VERSION.SDK_INT < 33) return;
        getting = SystemClock.elapsedRealtime() + 90000;
        getter.triggerModelDownload(intent(null));
        toGet(true);
    }

    private static boolean english(List<String> languages) {
        for (String l : languages) if (l.replace('_', '-').equalsIgnoreCase(ENGLISH)) return true;
        return false;
    }

    private boolean online() {
        ConnectivityManager m = (ConnectivityManager) activity.getSystemService(Context.CONNECTIVITY_SERVICE);
        Network n = m == null ? null : m.getActiveNetwork();
        NetworkCapabilities c = n == null ? null : m.getNetworkCapabilities(n);
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    // ---- Listening.

    private void whenAllowed(Runnable start) {
        if (shut) return;
        if (allowed()) start.run();
        else {
            waiting = start;
            tell("asking");
            activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
        }
    }

    private boolean allowed() {
        return activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void answered() {
        Runnable start = waiting;
        waiting = null;
        if (start == null || shut) return;
        if (allowed()) {
            start.run();
            check0();           // some only say what they know once they may listen
        } else {
            failed("permission");
            needs.refusedMicrophone();
        }
    }

    private Intent intent(String words) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, ENGLISH)
                .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, activity.getPackageName())
                .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 8);
        if (words != null && Build.VERSION.SDK_INT >= 33) {
            // Everything there is to draw, so an unclear "zebra" isn't heard as something odd.
            try {
                JSONArray a = new JSONArray(words);
                ArrayList<String> list = new ArrayList<>();
                for (int k = 0; k < a.length(); k++) list.add(a.getString(k));
                i.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, list);
            } catch (JSONException e) {
                throw new IllegalArgumentException(e);
            }
        }
        return i;
    }

    private void listen0(String words) {
        if (shut) return;
        stop0();
        final boolean local = onTablet && hasLocal();
        if (!local && !SpeechRecognizer.isRecognitionAvailable(activity)) {
            state("none");
            failed("language");
            return;
        }
        final SpeechRecognizer r = ears = make(local);
        r.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle b) {
                if (ears != r) return;
                ready = true;
                low = Float.MAX_VALUE;
                high = -Float.MAX_VALUE;
                patience(10000);
            }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onBufferReceived(byte[] b) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int type, Bundle b) { }

            @Override public void onRmsChanged(float db) {
                if (ears != r) return;
                low = Math.min(low, db);
                high = Math.max(high, db);
                tell("level", "v", Math.max(0, Math.min(1, (db + 2) / 12)));
            }
            @Override public void onPartialResults(Bundle b) {
                List<String> a = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (ears != r || a == null || a.isEmpty() || a.get(0).trim().isEmpty()) return;
                sofar = a.get(0);
                patience(5000);
                tell("partial", "text", sofar);
            }
            @Override public void onResults(Bundle b) {
                if (ears != r) return;
                JSONArray alts = new JSONArray();
                List<String> a = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (a != null) for (String s : a) if (!s.trim().isEmpty()) alts.put(s);
                stop0();
                tell("heard", "alts", alts, "offline", !online());
            }
            @Override public void onError(int error) {
                if (ears != r) return;
                boolean deaf = deaf();
                stop0();
                Log.w("Ears", (local ? "on the tablet: " : "the usual one: ") + error);
                if (error == SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED || error == SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE) {
                    if (local && SpeechRecognizer.isRecognitionAvailable(activity)) {
                        onTablet = false;           // the tablet's usual recognizer may have English of its own
                        listen0(words);
                    } else {
                        failed("language");
                    }
                } else if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || error == SpeechRecognizer.ERROR_SERVER) {
                    failed("language");
                } else if (local && !allowedOnly(error) && SpeechRecognizer.isRecognitionAvailable(activity)) {
                    onTablet = false;               // this one can't use the microphone now, the usual one perhaps can
                    listen0(words);
                } else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    failed("permission");
                    if (allowed()) needs.helper(usual());
                    else needs.refusedMicrophone();
                } else if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                    failed(deaf ? "deaf" : "nothing");
                } else {
                    failed("busy");
                }
            }
        });
        r.startListening(intent(words));
        quiet = () -> gaveUp(local, words);
        patience(local ? 3000 : 6000);
    }

    /** Errors that say nothing about whether the recognizer works: there was no word in it. */
    private static boolean allowedOnly(int error) {
        return error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
    }

    /** It listened and there was no sound at all, not even a rustle: Android gives that when the tablet's microphone switch is off. */
    private boolean deaf() { return ready && high >= low && high - low < 0.05f; }

    /** The app that is the tablet's usual recognizer. */
    private String usual() {
        String s = android.provider.Settings.Secure.getString(activity.getContentResolver(), "voice_recognition_service");
        android.content.ComponentName c = s == null ? null : android.content.ComponentName.unflattenFromString(s);
        return c == null ? "" : c.getPackageName();
    }

    private void patience(int ms) {
        main.removeCallbacks(quiet);
        main.postDelayed(quiet, ms);
    }

    private void gaveUp(boolean local, String words) {
        if (ears == null) return;
        String heard = sofar;
        boolean began = ready, deaf = deaf();
        stop0();
        Log.w("Ears", "no answer, " + (began ? "listening" : "never began"));
        if (local && !began && SpeechRecognizer.isRecognitionAvailable(activity)) {
            asleep = true;
            onTablet = false;
            listen0(words);
        } else if (heard != null) tell("heard", "alts", new JSONArray().put(heard), "offline", !online());
        else failed(deaf ? "deaf" : began ? "nothing" : "slow");
    }

    private void stop0() {
        SpeechRecognizer r = ears;
        ears = null;
        ready = false;
        sofar = null;
        if (quiet != null) main.removeCallbacks(quiet);
        if (r == null) return;
        r.cancel();
        r.destroy();
    }

    private void state(String state) {
        tell("state", "state", state);
    }

    private void failed(String why) {
        tell("failed", "why", why);
    }

    private void tell(String event, Object... fields) {
        if (shut) return;
        try {
            JSONObject o = new JSONObject().put("e", event);
            for (int i = 0; i < fields.length; i += 2) o.put((String) fields[i], fields[i + 1]);
            web.evaluateJavascript("window.__ears && __ears(" + o + ")", null);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    void shutdown() {
        stop0();
        main.removeCallbacks(again);
        if (getter != null && getter != asking) getter.destroy();
        if (asking != null) asking.destroy();
        asking = getter = null;
        shut = true;
    }
}
