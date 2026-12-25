package com.hoffman.arcade;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionOptions;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionType;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Two tablets, one game, no internet: Google's Nearby Connections finds the other tablet and carries short messages
 * over whatever radio works (Bluetooth, or Wi-Fi without a network). One side hosts and says yes; the other looks and asks.
 *
 * The page calls window.AndroidLink and hears back through window.__link({ e: ... }); js/link.js in the game is
 * the other half. The same as Mortal Hangman's, plus the ears. Everything here runs on the main thread, where Nearby also calls back.
 */
final class Link {

    private static final String SERVICE = "com.hoffman.doodleheat.link";
    private static final Strategy STRATEGY = Strategy.P2P_STAR;

    private final Activity activity;
    private final WebView web;
    private final ConnectionsClient nearby;
    private final Handler main = new Handler(Looper.getMainLooper());

    private final Ears ears;        // listening for guesses
    private final Invites invites;  // finding players and inviting them
    private final Needs needs;      // the permissions, checked each time the game is opened
    private Runnable waiting;       // what to start once the permission question is answered
    private String peer;            // the endpoint we're connected to
    private boolean hosting, shut;
    private int round;              // goes up with every host, join or stop, so late results of an earlier one are ignored

    @SuppressLint({"AddJavascriptInterface", "JavascriptInterface"})
    Link(Activity activity, WebView web) {
        this.activity = activity;
        this.web = web;
        nearby = Nearby.getConnectionsClient(activity.getApplicationContext());
        web.addJavascriptInterface(new Page(), "AndroidLink");
        invites = new Invites(activity, web);
        needs = new Needs(activity);
        ears = new Ears(activity, web, needs);
    }

    /** What the page can call. These arrive on another thread. */
    private final class Page {
        @JavascriptInterface public void host(String name) { main.post(() -> whenAllowed(() -> advertise(name))); }
        @JavascriptInterface public void join() { main.post(() -> whenAllowed(Link.this::discover)); }
        @JavascriptInterface public void connect(String id, String name) { main.post(() -> request(id, name)); }
        @JavascriptInterface public void accept(String id) { main.post(() -> accept0(id)); }
        @JavascriptInterface public void reject(String id) { main.post(() -> { if (!shut) nearby.rejectConnection(id); }); }
        @JavascriptInterface public void send(String text) { main.post(() -> send0(text)); }
        @JavascriptInterface public void stop() { main.post(Link.this::reset); }
    }

    // ---- Before starting: permission, Bluetooth, and on older Androids the location switch.

    private void whenAllowed(Runnable start) {
        if (shut) return;
        if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(activity) != ConnectionResult.SUCCESS) {
            trouble("play");
            return;
        }
        String[] missing = missing();
        if (missing.length > 0) {
            waiting = start;
            activity.requestPermissions(missing, 1);
            return;
        }
        begin(start);
    }

    /** The game was opened, perhaps by tapping an invitation. */
    void opened(Intent i) { invites.opened(i); }

    void check() { needs.check(); }

    void asked(boolean answered) {
        needs.asked(answered);
        invites.told();
    }

    void answered() {
        if (waiting != null || invites.waits()) needs.refused();
        invites.answered();
        ears.answered();
        Runnable start = waiting;
        waiting = null;
        if (start == null || shut) return;
        if (missing().length > 0) trouble("permission");
        else begin(start);
    }

    private void begin(Runnable start) {
        if (!bluetoothOn()) {
            trouble("bluetooth");
            return;
        }
        if (Build.VERSION.SDK_INT <= 32 && !locationOn()) {
            trouble("location");
            return;
        }
        reset();
        start.run();
    }

    private String[] missing() {
        List<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 31) {
            need.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            need.add(Manifest.permission.BLUETOOTH_CONNECT);
            need.add(Manifest.permission.BLUETOOTH_SCAN);
        }
        if (Build.VERSION.SDK_INT >= 33) need.add(Manifest.permission.NEARBY_WIFI_DEVICES);
        else {
            need.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            if (Build.VERSION.SDK_INT >= 29) need.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        List<String> out = new ArrayList<>();
        for (String p : need) if (activity.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) out.add(p);
        return out.toArray(new String[0]);
    }

    /** Off: shows Android's own "turn on Bluetooth?" question, and the page says to try again. */
    @SuppressLint("MissingPermission")
    private boolean bluetoothOn() {
        BluetoothManager m = (BluetoothManager) activity.getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter a = m == null ? null : m.getAdapter();
        if (a == null || a.isEnabled()) return true;
        try {
            activity.startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE));
        } catch (RuntimeException e) {
            // no such screen on this tablet: the message on the page is enough
        }
        return false;
    }

    private boolean locationOn() {
        LocationManager m = (LocationManager) activity.getSystemService(Context.LOCATION_SERVICE);
        return m == null || m.isProviderEnabled(LocationManager.GPS_PROVIDER) || m.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
    }

    // ---- Finding each other.

    private void advertise(String name) {
        hosting = true;
        int mine = round;
        nearby.startAdvertising(name, SERVICE, lifecycle(mine), new AdvertisingOptions.Builder().setStrategy(STRATEGY)
                .setConnectionType(ConnectionType.NON_DISRUPTIVE).build()).addOnFailureListener(e -> failed(mine, e));
    }

    private void discover() {
        hosting = false;
        int mine = round;
        nearby.startDiscovery(SERVICE, new EndpointDiscoveryCallback() {
            @Override public void onEndpointFound(String id, DiscoveredEndpointInfo info) {
                if (mine == round) tell("found", "id", id, "name", info.getEndpointName());
            }
            @Override public void onEndpointLost(String id) {
                if (mine == round) tell("gone", "id", id);
            }
        }, new DiscoveryOptions.Builder().setStrategy(STRATEGY).build()).addOnFailureListener(e -> failed(mine, e));
    }

    private void request(String id, String name) {
        if (shut) return;
        int mine = round;
        nearby.requestConnection(name, id, lifecycle(mine), new ConnectionOptions.Builder()
                .setConnectionType(ConnectionType.NON_DISRUPTIVE).build()).addOnFailureListener(e -> failed(mine, e));
    }

    private void accept0(String id) {
        if (shut) return;
        int mine = round;
        nearby.acceptConnection(id, payloads).addOnFailureListener(e -> failed(mine, e));
    }

    private ConnectionLifecycleCallback lifecycle(int mine) {
        return new ConnectionLifecycleCallback() {
            @Override public void onConnectionInitiated(String id, ConnectionInfo info) {
                if (mine != round) nearby.rejectConnection(id);
                else if (hosting) tell("ask", "id", id, "name", info.getEndpointName());
                else accept0(id);                       // we did the asking
            }
            @Override public void onConnectionResult(String id, ConnectionResolution result) {
                if (mine != round) return;
                if (result.getStatus().isSuccess()) {
                    peer = id;
                    nearby.stopAdvertising();
                    nearby.stopDiscovery();
                    tell("linked", "id", id);
                } else {
                    tell("refused");
                }
            }
            @Override public void onDisconnected(String id) {
                if (mine != round || !id.equals(peer)) return;
                peer = null;
                tell("lost");
            }
        };
    }

    // ---- Talking.

    private final PayloadCallback payloads = new PayloadCallback() {
        @Override public void onPayloadReceived(String id, Payload p) {
            byte[] b = p.asBytes();
            if (b != null && id.equals(peer)) tell("msg", "d", new String(b, StandardCharsets.UTF_8));
        }
        @Override public void onPayloadTransferUpdate(String id, PayloadTransferUpdate update) { }
    };

    private void send0(String text) {
        if (peer != null && !shut) nearby.sendPayload(peer, Payload.fromBytes(text.getBytes(StandardCharsets.UTF_8)));
    }

    private void failed(int mine, Exception e) {
        if (mine != round) return;
        Log.w("Link", e);
        tell("error", "why", "other", "code", e instanceof ApiException ? String.valueOf(((ApiException) e).getStatusCode()) : e.getClass().getSimpleName());
    }

    private void trouble(String why) {
        tell("error", "why", why);
    }

    private void tell(String event, String... fields) {
        if (shut) return;
        try {
            JSONObject o = new JSONObject().put("e", event);
            for (int i = 0; i < fields.length; i += 2) o.put(fields[i], fields[i + 1]);
            web.evaluateJavascript("window.__link && __link(" + o + ")", null);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    private void reset() {
        round++;
        peer = null;
        nearby.stopAdvertising();
        nearby.stopDiscovery();
        nearby.stopAllEndpoints();
    }

    void shutdown() {
        if (shut) return;
        invites.shutdown();
        needs.shutdown();
        ears.shutdown();
        reset();
        shut = true;
    }
}
