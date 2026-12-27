package com.hoffman.arcade;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/**
 * Very short messages that every tablet nearby can hear, over Bluetooth LE and with no connection: "who has this game?",
 * "I do, I'm Ann", "Ann invites Bob", "got it / coming / not now". Once both are in the game, Link.java takes over.
 *
 * Android itself listens for the ones that should wake a tablet (arm), so the game doesn't have to be running and nothing
 * of ours stays in memory. That ends when Bluetooth is switched off or the tablet restarts, so it's set again whenever the
 * game opens, after a restart, and every quarter of an hour (Rearm).
 *
 * A message is 14 bytes and a name: H G, format, game, kind, from (4), to (4), number, name or answer.
 */
final class Air {

    static final int CALL = 0x81, INVITE = 0x82, CANCEL = 0x83;    // these wake a tablet: the top bit is what Android looks for
    static final int HERE = 0x01, ANSWER = 0x02;
    static final int GOT = 1, COMING = 2, NOT_NOW = 3;

    private static final int COMPANY = 0xFFFF;      // Bluetooth's number for "no company"
    private static final int NAME = 13;             // bytes left for it
    private static final String TAG = "Air";

    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final ArrayDeque<Long> starts = new ArrayDeque<>();      // when we started listening, lately
    private static Message saying;
    private static volatile boolean armed;
    private static ScanCallback ear;

    private Air() { }

    /** One message. */
    static final class Note {
        final int kind, from, to, number, answer;
        final String name;

        private Note(byte[] b) {
            kind = b[4] & 255;
            from = number(b, 5);
            to = number(b, 9);
            number = b[13] & 255;
            answer = kind == ANSWER && b.length > 14 ? b[14] : 0;
            name = kind == ANSWER ? "" : new String(b, 14, b.length - 14, StandardCharsets.UTF_8).replaceAll("[|\\p{Cntrl}\uFFFD]", "").trim();
        }

        static Note read(Context c, ScanResult r) {
            ScanRecord record = r.getScanRecord();
            byte[] b = record == null ? null : record.getManufacturerSpecificData(COMPANY);
            if (b == null || b.length < 14 || b[0] != 'H' || b[1] != 'G' || b[2] != 1 || b[3] != game(c)) return null;
            Note n = new Note(b);
            return n.from == me(c) ? null : n;
        }

    }

    static String hex(int id) { return String.format(Locale.ROOT, "%08x", id); }

    private static int number(byte[] b, int at) {
        return (b[at] & 255) << 24 | (b[at + 1] & 255) << 16 | (b[at + 2] & 255) << 8 | b[at + 3] & 255;
    }

    private static byte game(Context c) { return (byte) c.getString(R.string.game).charAt(0); }

    // ---- Who we are. Kept outside the page, because the page isn't there when a message wakes us.

    static SharedPreferences saved(Context c) { return c.getSharedPreferences("invites", Context.MODE_PRIVATE); }

    static synchronized int me(Context c) {
        int id = saved(c).getInt("id", 0);
        while (id == 0) {
            id = new SecureRandom().nextInt();
            saved(c).edit().putInt("id", id).apply();
        }
        return id;
    }

    static String name(Context c) { return saved(c).getString("name", ""); }

    // ---- May we, and can we?

    /** Before Android 12, listening while the game is closed would need the tablet's location at all times. Not worth that. */
    static boolean possible(Context c) {
        return Build.VERSION.SDK_INT >= 31 && c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE);
    }

    static boolean allowed(Context c) {
        return possible(c) && c.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
                && c.checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) == PackageManager.PERMISSION_GRANTED;
    }

    private static BluetoothAdapter adapter(Context c) {
        BluetoothManager m = (BluetoothManager) c.getApplicationContext().getSystemService(Context.BLUETOOTH_SERVICE);     // always the same one: see Message
        return m == null ? null : m.getAdapter();
    }

    static boolean on(Context c) {
        BluetoothAdapter a = adapter(c);
        return a != null && a.isEnabled();
    }

    // ---- Saying.

    static byte[] note(Context c, int kind, int to, int number, int answer) {
        byte[] text = kind == ANSWER ? new byte[]{(byte) answer} : cut(name(c));
        byte[] b = Arrays.copyOf(new byte[]{'H', 'G', 1, game(c), (byte) kind}, 14 + text.length);
        int me = me(c);
        for (int i = 0; i < 4; i++) {
            b[5 + i] = (byte) (me >> 24 - 8 * i);
            b[9 + i] = (byte) (to >> 24 - 8 * i);
        }
        b[13] = (byte) number;
        System.arraycopy(text, 0, b, 14, text.length);
        return b;
    }

    /** As much of the name as fits, without half a letter at the end. */
    private static byte[] cut(String name) {
        while (name.getBytes(StandardCharsets.UTF_8).length > NAME) name = name.substring(0, name.offsetByCodePoints(name.length(), -1));
        return name.getBytes(StandardCharsets.UTF_8);
    }

    /** Repeats one message for a while, instead of whatever was being said before. */
    @SuppressLint("MissingPermission")
    static void say(Context c, byte[] note, int ms) {
        MAIN.post(() -> {
            // the same again, shortly after: that one goes on
            if (saying == null || !saying.works || !Arrays.equals(saying.note, note) || SystemClock.elapsedRealtime() - saying.begun > 10000 || !on(c)) {
                hush(c);
                if (!allowed(c) || !on(c)) return;
                BluetoothLeAdvertiser a = adapter(c).getBluetoothLeAdvertiser();
                if (a == null) return;
                saying = new Message(a, note);
                saying.start();
            }
            Message it = saying;
            long end = it.end = SystemClock.elapsedRealtime() + ms;
            MAIN.postDelayed(() -> { if (saying == it && it.end == end) hush(c); }, ms);      // Android's own limit goes no further than 3 minutes
        });
    }

    @SuppressLint("MissingPermission")
    static void hush(Context c) {
        Message was = saying;
        saying = null;
        if (was != null) was.stop();
    }

    /**
     * One message, until it's stopped. Android forgets to stop one that hasn't quite started yet, or that is stopped through
     * another BluetoothAdapter than it was started with. It then goes out for as long as the app lives, and an old
     * invitation comes up on the other tablet again and again. So this waits until it has started.
     */
    private static final class Message extends AdvertiseCallback {
        final BluetoothLeAdvertiser by;
        final byte[] note;
        boolean works = true, started, over;
        final long begun = SystemClock.elapsedRealtime();
        long end;

        Message(BluetoothLeAdvertiser by, byte[] note) { this.by = by; this.note = note; }

        @SuppressLint("MissingPermission")
        void start() {
            try {
                by.startAdvertising(new AdvertiseSettings.Builder().setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                                .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH).setConnectable(false).build(),
                        new AdvertiseData.Builder().addManufacturerData(COMPANY, note).build(), this);
            } catch (RuntimeException e) {
                works = false;
                Log.w(TAG, e);
            }
        }

        @SuppressLint("MissingPermission")
        void stop() {
            over = true;
            if (!started) return;
            try {
                by.stopAdvertising(this);
            } catch (RuntimeException e) {
                Log.w(TAG, e);       // Bluetooth is off, or no longer allowed: then it has stopped as well
            }
        }

        @Override public void onStartSuccess(AdvertiseSettings s) {
            started = true;
            if (over) stop();
        }

        @Override public void onStartFailure(int code) {
            works = false;
            Log.w(TAG, "say " + code);
        }
    }

    // ---- Listening.

    static BluetoothLeScanner scanner(Context c) { return allowed(c) && on(c) ? adapter(c).getBluetoothLeScanner() : null; }

    /** This game's messages; or only the ones that should wake a tablet. */
    static List<ScanFilter> filter(Context c, boolean waking) {
        byte wake = (byte) (waking ? 0x80 : 0);
        return Collections.singletonList(new ScanFilter.Builder().setManufacturerData(COMPANY,
                new byte[]{'H', 'G', 1, game(c), wake}, new byte[]{-1, -1, -1, -1, wake}).build());
    }

    /**
     * Android quietly ignores an app that starts listening more than 5 times in 30 seconds. This runs it at once, or as
     * soon as that's allowed. If a newer one with the same name comes along first, only that one runs.
     */
    static synchronized void listen(String what, Runnable start) {
        MAIN.removeCallbacksAndMessages(what);
        long now = SystemClock.elapsedRealtime();
        while (!starts.isEmpty() && now - starts.peek() > 32000) starts.remove();
        if (starts.size() < 5) {
            starts.add(now);
            start.run();
        } else {
            MAIN.postAtTime(() -> listen(what, start), what, SystemClock.uptimeMillis() + 32100 - (now - starts.peek()));
        }
    }

    /**
     * As long as the game is open it listens itself as well. What comes through Android (Invited) waits its turn there, and
     * on a busy tablet that can take most of a minute.
     */
    @SuppressLint("MissingPermission")
    static void ear(Context c, boolean on) {
        Context app = c.getApplicationContext();
        MAIN.removeCallbacksAndMessages("ear");
        BluetoothLeScanner s = scanner(app);
        ScanCallback was = ear;
        ear = null;
        try {
            if (was != null && s != null) s.stopScan(was);
        } catch (RuntimeException e) {
            Log.w(TAG, e);
        }
        if (!on || s == null) return;
        ScanCallback it = ear = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                if (this == ear) Invited.hear(app, Collections.singletonList(r));
            }
            @Override public void onScanFailed(int code) { Log.w(TAG, "ear " + code); }
        };
        listen("ear", () -> {
            BluetoothLeScanner now = scanner(app);
            if (it != ear || now == null) return;
            try {
                now.startScan(filter(app, true), new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_POWER).build(), it);
            } catch (RuntimeException e) {
                Log.w(TAG, e);
            }
        });
    }

    /** Listen for invitations, unless we already do. */
    static boolean arm(Context c) { return armed && on(c) || rearm(c); }

    /** Ask Android to wake us (Invited) when someone is looking for players, or invites this one. */
    static boolean rearm(Context c) {
        armed = false;
        if (scanner(c) == null || name(c).isEmpty()) return false;
        Context app = c.getApplicationContext();
        listen("arm", () -> armed = arm0(app));
        ear(app, Invites.alive());
        return true;
    }

    @SuppressLint("MissingPermission")
    private static boolean arm0(Context c) {
        BluetoothLeScanner s = scanner(c);
        if (s == null) return false;
        PendingIntent heard = PendingIntent.getBroadcast(c, 1, new Intent(c, Invited.class).setAction(Invited.HEARD),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);       // Android puts what it heard into it
        try {
            s.stopScan(heard);
            int code = s.startScan(filter(c, true), new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_POWER).build(), heard);
            if (code != 0) Log.w(TAG, "arm " + code);
            JobScheduler jobs = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (jobs.getPendingJob(1) == null) {
                jobs.schedule(new JobInfo.Builder(1, new ComponentName(c, Rearm.class)).setPeriodic(15 * 60000).setPersisted(true).build());
            }
            return code == 0;
        } catch (RuntimeException e) {
            Log.w(TAG, e);
            return false;
        }
    }
}
