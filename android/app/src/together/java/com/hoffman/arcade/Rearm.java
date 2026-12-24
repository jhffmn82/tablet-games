package com.hoffman.arcade;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Every quarter of an hour: listen for invitations again, in case Bluetooth was off for a while. */
public class Rearm extends JobService {
    @Override
    public boolean onStartJob(JobParameters p) {
        Air.rearm(this);
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return false;
    }
}
