package com.openidear.owlofi.localreminder

import android.app.NotificationManager
import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.PersistableBundle
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val JOB_ID = 7201
private const val WINDOW_MS = 60 * 60 * 1000L

/** One local reminder at a time. No server and no push service is involved. */
class LocalReminderModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext
      ?: throw Exceptions.ReactContextLost()

  private val scheduler: JobScheduler
    get() = context.getSystemService(JobScheduler::class.java)

  override fun definition() = ModuleDefinition {
    Name("OwlofiLocalReminder")

    Function("canNotify") {
      val manager = context.getSystemService(NotificationManager::class.java)
      val channelOff = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        manager.getNotificationChannel(CHANNEL_ID)?.importance ==
        NotificationManager.IMPORTANCE_NONE
      manager.areNotificationsEnabled() && !channelOff
    }

    Function("schedule") { atMs: Double, title: String, body: String, url: String ->
      ReminderJob.createChannel(context)
      val wait = (atMs.toLong() - System.currentTimeMillis()).coerceAtLeast(0)
      val job = JobInfo.Builder(JOB_ID, ComponentName(context, ReminderJob::class.java))
        .setMinimumLatency(wait)
        .setOverrideDeadline(wait + WINDOW_MS)
        .setPersisted(true)
        .setExtras(
          PersistableBundle().apply {
            putString(EXTRA_TITLE, title)
            putString(EXTRA_BODY, body)
            putString(EXTRA_URL, url)
          }
        )
        .build()
      scheduler.schedule(job) == JobScheduler.RESULT_SUCCESS
    }

    Function("cancel") {
      scheduler.cancel(JOB_ID)
    }
  }
}
