package com.hoffman.arcade;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Finding players nearby and inviting them, for the page. It calls window.AndroidInvite and hears back through
 * window.__invite({ e: ... }):
 *   near      { id, name }            a tablet that has this game
 *   inviting  { id, key }             the invitation is out; host a game with this key (always the same on one tablet, so
 *                                     several can be invited to one game) and let in the tablet with this id
 *   answer    { id, what }            1 their tablet shows it, 2 they're coming, 3 not now
 *   trouble   { why }                 permission, bluetooth or other
 *   ready     { on, notes }           after ready(): can we be found, and may we show notifications?
 *   join      { key, name }           this player said yes to an invitation: join the game with this key
 */
final class Invites {

    static final int WAIT = 300000;         // how long an invitation counts
    static volatile boolean searching;
    private static Invites current;         // of the game that is open, on the screen or not

    private final Activity activity;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final BroadcastReceiver bluetooth;
    private int number = new Random().nextInt(256);     // of the last invitation
    private Runnable waiting;               // what to do once the permission question is answered
    private ScanCallback listening;
    private int asked, askedNumber;         // whom we invited last, as long as they haven't said yes or no
    private JSONObject joining;             // an accepted invitation the page hasn't collected yet
    private boolean shut;

    @SuppressLint({"AddJavascriptInterface", "JavascriptInterface"})
    Invites(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        web.addJavascriptInterface(new Page(), "AndroidInvite");
        bluetooth = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) {
                if (i.getIntExtra(BluetoothAdapter.EXTRA_STATE, 0) == BluetoothAdapter.STATE_ON) Air.rearm(activity);
            }
        };
        activity.registerReceiver(bluetooth, new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED));
        current = this;
        Air.rearm(activity);
    }

    static boolean alive() { return current != null; }

    /** What the page can call. These arrive on another thread. */
    private final class Page {
        @JavascriptInterface public boolean possible() { return Air.possible(activity); }
        @JavascriptInterface public String me() { return Air.hex(Air.me(activity)); }
        /** Be findable under this name. ask: may bring up Android's questions. */
        @JavascriptInterface public void ready(String name, boolean ask) {
            main.post(() -> {
                if (shut) return;
                Air.saved(activity).edit().putString("name", name).apply();
                if (ask) whenAllowed(Invites.this::tellReady);
                else tellReady();
            });
        }
        @JavascriptInterface public void find() { main.post(() -> whenAllowed(Invites.this::search)); }
        @JavascriptInterface public void invite(String id) { main.post(() -> invite0(id)); }
        @JavascriptInterface public void stop() { main.post(() -> { stop0(); takeBack(); }); }
        /** An invitation that opened the game, once; or nothing. */
        @JavascriptInterface public synchronized String opened() {
            JSONObject j = joining;
            joining = null;
            return j == null ? "" : j.toString();
        }
    }

    /** We stop waiting: the invitation comes down on the other tablet. */
    private void takeBack() {
        if (asked == 0) return;
        Air.say(activity, Air.note(activity, Air.CANCEL, asked, askedNumber, 0), 8000);
        asked = 0;
    }

    private void whenAllowed(Runnable then) {
        if (shut) return;
        if (!Air.possible(activity)) {
            tell("trouble", "why", "other");
            return;
        }
        List<String> need = new ArrayList<>();
        for (String p : new String[]{Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT,
                Build.VERSION.SDK_INT >= 33 ? Manifest.permission.NEARBY_WIFI_DEVICES : Manifest.permission.BLUETOOTH_SCAN,
                Build.VERSION.SDK_INT >= 33 ? Manifest.permission.POST_NOTIFICATIONS : Manifest.permission.BLUETOOTH_SCAN}) {
            if (activity.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) need.add(p);
        }
        if (need.isEmpty()) {
            then.run();
            return;
        }
        waiting = then;
        activity.requestPermissions(need.toArray(new String[0]), 2);
    }

    boolean waits() { return waiting != null; }

    /** The permissions may have changed (Needs): the page wants to know. */
    void told() { if (!shut) tellReady(); }

    /** The questions are answered, ours or Link's. Without notifications, finding others still works. */
    void answered() {
        Air.arm(activity);
        Runnable then = waiting;
        waiting = null;
        if (then == null || shut) return;
        if (Air.allowed(activity)) then.run();
        else tell("trouble", "why", "permission");
    }

    private void tellReady() {
        boolean on = Air.arm(activity);
        boolean notes = activity.getSystemService(NotificationManager.class).areNotificationsEnabled();
        tell("ready", "on", on, "notes", notes);
    }

    @SuppressLint("MissingPermission")
    private void search() {
        stop0();
        if (!Air.on(activity)) {
            try {
                activity.startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE));
            } catch (RuntimeException e) {
                // no such screen on this tablet: the message on the page is enough
            }
            tell("trouble", "why", "bluetooth");
            return;
        }
        tellReady();
        BluetoothLeScanner s = Air.scanner(activity);
        if (s == null) {
            tell("trouble", "why", "other");
            return;
        }
        ScanCallback it = listening = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                if (this == listening) heard(Air.Note.read(activity, r));
            }
            @Override public void onScanFailed(int code) {
                Log.w("Invites", "find " + code);
                if (this == listening) tell("trouble", "why", "other");
            }
        };
        Air.listen("find", () -> {
            if (it == listening) s.startScan(Air.filter(activity, false), new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), it);
        });
        searching = true;
        Air.say(activity, Air.note(activity, Air.CALL, 0, 0, 0), WAIT);
    }

    private void heard(Air.Note n) {
        if (n == null) return;
        if (n.kind == Air.HERE || n.kind == Air.CALL) tell("near", "id", Air.hex(n.from), "name", n.name);
        else if (n.kind == Air.ANSWER && n.to == Air.me(activity)) {
            if (n.from == asked && (n.answer == Air.COMING || n.answer == Air.NOT_NOW)) asked = 0;
            tell("answer", "id", Air.hex(n.from), "what", n.answer);
        }
    }

    private void invite0(String id) {
        if (shut || listening == null) return;
        int to;
        try {
            to = Integer.parseUnsignedInt(id, 16);
        } catch (NumberFormatException e) {
            return;
        }
        number = number + 1 & 255;
        asked = to;
        askedNumber = number;
        Air.say(activity, Air.note(activity, Air.INVITE, to, number, 0), WAIT);
        tell("inviting", "id", id, "key", Air.hex(Air.me(activity)));
    }

    @SuppressLint("MissingPermission")
    private void stop0() {
        ScanCallback was = listening;
        listening = null;
        searching = false;
        if (was == null) return;
        BluetoothLeScanner s = Air.scanner(activity);
        try {
            if (s != null) s.stopScan(was);
        } catch (RuntimeException e) {
            Log.w("Invites", e);
        }
        Air.hush(activity);
    }

    /** The game was opened by tapping an invitation. */
    void opened(Intent i) {
        if (i == null || shut || !i.hasExtra("key")) return;
        String key = i.getStringExtra("key"), name = i.getStringExtra("name");
        int from = i.getIntExtra("from", 0), number = i.getIntExtra("number", 0);
        for (String extra : new String[]{"key", "name", "from", "number"}) i.removeExtra(extra);
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;       // an old one, from the list of recent apps
        Invited.clear(activity);
        stop0();
        asked = 0;
        Air.say(activity, Air.note(activity, Air.ANSWER, from, number, Air.COMING), 10000);
        try {
            synchronized (this) { joining = new JSONObject().put("e", "join").put("key", key).put("name", name); }
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        web.evaluateJavascript("window.__invite && __invite({ e: 'opened' })", null);        // it collects it with opened(); a page that is still loading does so when it's ready
    }

    private void tell(String event, Object... fields) {
        if (shut) return;
        try {
            JSONObject o = new JSONObject().put("e", event);
            for (int i = 0; i < fields.length; i += 2) o.put((String) fields[i], fields[i + 1]);
            web.evaluateJavascript("window.__invite && __invite(" + o + ")", null);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    void shutdown() {
        if (shut) return;
        stop0();
        takeBack();
        shut = true;
        activity.unregisterReceiver(bluetooth);
        if (current != this) return;        // opened again meanwhile
        current = null;
        Air.ear(activity, false);
    }
}
