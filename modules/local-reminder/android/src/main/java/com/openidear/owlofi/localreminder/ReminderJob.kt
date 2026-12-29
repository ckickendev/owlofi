package com.openidear.owlofi.localreminder

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

internal const val CHANNEL_ID = "owlofi_reminders"
internal const val EXTRA_TITLE = "title"
internal const val EXTRA_BODY = "body"
internal const val EXTRA_URL = "url"
private const val NOTIFICATION_ID = 7201

/** Shows the one reminder. Android runs this even when the app is closed. */
class ReminderJob : JobService() {
  override fun onStartJob(params: JobParameters): Boolean {
    val extras = params.extras
    val manager = getSystemService(NotificationManager::class.java)
    createChannel(this)

    val open = Intent(Intent.ACTION_VIEW, Uri.parse(extras.getString(EXTRA_URL)))
      .setPackage(packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val body = extras.getString(EXTRA_BODY)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    val notification = builder
      .setSmallIcon(R.drawable.owlofi_reminder)
      .setContentTitle(extras.getString(EXTRA_TITLE))
      .setContentText(body)
      .setStyle(Notification.BigTextStyle().bigText(body))
      .setAutoCancel(true)
      .setContentIntent(
        PendingIntent.getActivity(
          this,
          NOTIFICATION_ID,
          open,
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
      )
      .build()
    manager.notify(NOTIFICATION_ID, notification)
    return false
  }

  override fun onStopJob(params: JobParameters): Boolean = false

  companion object {
    fun createChannel(context: Context) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.getSystemService(NotificationManager::class.java)
          .createNotificationChannel(
            NotificationChannel(
              CHANNEL_ID,
              "Trial reminders",
              NotificationManager.IMPORTANCE_DEFAULT
            )
          )
      }
    }
  }
}
