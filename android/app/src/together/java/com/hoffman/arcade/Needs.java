package com.hoffman.arcade;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.bluetooth.BluetoothAdapter;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Each time the game is opened: does it have what playing together needs? If not, it asks.
 *
 * One round per opening, whatever the answers are, so it can never go in circles: our question, Android's questions, and
 * if Android no longer asks (after two refusals it says no by itself) the way to its settings page. Coming back from that
 * page isn't an opening. Then at most one question about Bluetooth.
 */
final class Needs {

    static final int CODE = 3;
    private static final long SETTINGS = 10 * 60000;       // coming back within this time counts as coming from the settings page

    private static boolean busy;            // a question is on the screen
    private static long sent = -SETTINGS;   // when we opened the settings page

    private final Activity activity;
    private boolean before;                 // had some of them been refused, so that Android asks once more?
    private long since;                     // when we asked
    private boolean shut;

    Needs(Activity activity) { this.activity = activity; }

    /** The game was opened. */
    void check() {
        if (shut || busy || activity.isFinishing() || !Air.possible(activity)) return;
        boolean back = SystemClock.elapsedRealtime() - sent < SETTINGS;
        sent = -SETTINGS;
        if (back) return;
        List<String> missing = missing();
        if (missing.isEmpty()) {
            bluetooth();
            return;
        }
        if (silent(missing, false)) {
            settings(missing);
            return;
        }
        busy = true;
        new AlertDialog.Builder(activity)
                .setTitle("Playing together needs your OK")
                .setMessage("Tap Allow each time Android asks.\n\n" + why(missing))
                .setPositiveButton("Next", (d, w) -> {
                    before = rationale(missing);
                    since = SystemClock.elapsedRealtime();
                    activity.requestPermissions(missing.toArray(new String[0]), CODE);
                })
                .setNegativeButton("Not now", (d, w) -> busy = false)
                .setOnCancelListener(d -> busy = false)
                .show();
    }

    /** Android's questions are over. answered: false if it never showed them, because another one was open. */
    void asked(boolean answered) {
        busy = false;
        if (shut || !answered) return;
        List<String> missing = missing();
        silent(missing, false);         // remembers what was refused just now
        if (missing.isEmpty()) bluetooth();
        else if (!before && silent(missing, SystemClock.elapsedRealtime() - since < 1500)) settings(missing);
        // Otherwise someone has just said no. We ask again the next time the game is opened.
    }

    /** The player tapped something that needs them. If Android said no by itself, show the way to its settings page. */
    void refused() {
        List<String> missing = missing();
        missing.remove(Manifest.permission.RECORD_AUDIO);       // the game goes on without it
        refused(missing);
    }

    /** The player tapped the microphone, and it isn't allowed. */
    void refusedMicrophone() {
        List<String> missing = missing();
        missing.retainAll(Arrays.asList(Manifest.permission.RECORD_AUDIO));
        refused(missing);
    }

    private void refused(List<String> missing) {
        if (shut || busy || missing.isEmpty()) return;
        if (silent(missing, false)) settings(missing);
    }

    /** The game may use the microphone, but the app that turns speech into words may not. */
    void helper(String name) {
        if (shut || busy) return;
        CharSequence label;
        try {
            label = activity.getPackageManager().getApplicationLabel(activity.getPackageManager().getApplicationInfo(name, 0));
        } catch (PackageManager.NameNotFoundException e) {
            return;
        }
        ask("The tablet's speech app needs the microphone", "\"" + label + "\" turns what you say into words. Tap Permissions there, then allow the microphone.", name);
    }

    private void settings(List<String> missing) {
        ask("Android doesn't ask any more", "Turn it on in the settings: tap Permissions there, then allow this.\n\n" + why(missing), activity.getPackageName());
    }

    private void ask(String title, String text, String app) {
        busy = true;
        new AlertDialog.Builder(activity)
                .setTitle(title)
                .setMessage(text)
                .setPositiveButton("Open settings", (d, w) -> {
                    busy = false;
                    try {
                        activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", app, null)));
                        sent = SystemClock.elapsedRealtime();
                    } catch (RuntimeException e) {
                        Log.w("Needs", e);
                    }
                })
                .setNegativeButton("Not now", (d, w) -> busy = false)
                .setOnCancelListener(d -> busy = false)
                .show();
    }

    private void bluetooth() {
        if (Air.on(activity)) return;
        try {
            activity.startActivity(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE));     // Android's own question
        } catch (RuntimeException e) {
            Log.w("Needs", e);
        }
    }

    /** Android wants an explanation first: it was refused once, and the next refusal is the last. */
    private boolean rationale(List<String> names) {
        for (String p : names) if (activity.shouldShowRequestPermissionRationale(p)) return true;
        return false;
    }

    /**
     * Does Android say no by itself to all of these? It doesn't tell. It does so once a permission was refused and it wants
     * no explanation any more, and then the answer comes at once (quick). Someone who just closes the question is asked again.
     */
    private boolean silent(List<String> names, boolean quick) {
        Set<String> once = new HashSet<>(Air.saved(activity).getStringSet("refused", new HashSet<>()));
        once.retainAll(names);          // what has been allowed since starts afresh
        boolean all = true;
        for (String p : names) {
            if (activity.shouldShowRequestPermissionRationale(p)) {
                once.add(p);
                all = false;
            } else if (!quick && !once.contains(p)) all = false;
        }
        Air.saved(activity).edit().putStringSet("refused", once).apply();
        return all;
    }

    private List<String> missing() {
        List<String> need = new ArrayList<>();
        need.add(Manifest.permission.BLUETOOTH_SCAN);
        need.add(Manifest.permission.BLUETOOTH_ADVERTISE);
        need.add(Manifest.permission.BLUETOOTH_CONNECT);
        if (Build.VERSION.SDK_INT >= 33) {
            need.add(Manifest.permission.NEARBY_WIFI_DEVICES);
            need.add(Manifest.permission.POST_NOTIFICATIONS);
        } else {
            need.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            need.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        need.add(Manifest.permission.RECORD_AUDIO);
        List<String> declared = new ArrayList<>(), out = new ArrayList<>();
        try {
            String[] all = activity.getPackageManager().getPackageInfo(activity.getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            if (all != null) declared.addAll(Arrays.asList(all));
        } catch (PackageManager.NameNotFoundException e) {
            return out;
        }
        for (String p : need) if (declared.contains(p) && activity.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) out.add(p);
        return out;
    }

    /** What the missing ones are for, by the names that Android's settings page uses. */
    private static String why(List<String> missing) {
        boolean near = false, place = false, notes = false, mic = false;
        for (String p : missing) {
            if (p.equals(Manifest.permission.POST_NOTIFICATIONS)) notes = true;
            else if (p.equals(Manifest.permission.RECORD_AUDIO)) mic = true;
            else if (p.contains("LOCATION")) place = true;
            else near = true;
        }
        List<String> s = new ArrayList<>();
        if (near) s.add("Nearby devices: to find the other tablet");
        if (place) s.add("Location: to find the other tablet");
        if (notes) s.add("Notifications: to see it when someone invites you");
        if (mic) s.add("Microphone: to hear your guesses");
        return String.join("\n", s);
    }

    void shutdown() {
        shut = true;
        busy = false;
    }
}
