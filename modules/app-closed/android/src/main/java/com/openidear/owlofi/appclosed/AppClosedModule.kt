package com.openidear.owlofi.appclosed

import android.app.Activity
import android.app.Application
import android.os.Bundle
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val APP_CLOSED = "onAppClosed"

/**
 * Tells JavaScript when the user swipes the app away from Recents.
 *
 * Android also destroys screens it only wants to rebuild or whose memory it
 * needs. Those are not finishing, and the music must go on through them.
 */
class AppClosedModule : Module() {
  private val callbacks = object : Application.ActivityLifecycleCallbacks {
    override fun onActivityDestroyed(activity: Activity) {
      if (activity.isFinishing) {
        sendEvent(APP_CLOSED)
      }
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit
    override fun onActivityStarted(activity: Activity) = Unit
    override fun onActivityResumed(activity: Activity) = Unit
    override fun onActivityPaused(activity: Activity) = Unit
    override fun onActivityStopped(activity: Activity) = Unit
    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit
  }

  private val application: Application?
    get() = appContext.reactContext?.applicationContext as? Application

  override fun definition() = ModuleDefinition {
    Name("OwlofiAppClosed")

    Events(APP_CLOSED)

    // Back on the first screen would finish the activity, which looks the same
    // as swiping the app away. Leaving it in the background keeps the music on.
    Function("moveToBackground") {
      appContext.currentActivity?.moveTaskToBack(true) ?: false
    }

    OnCreate {
      application?.registerActivityLifecycleCallbacks(callbacks)
    }

    OnDestroy {
      application?.unregisterActivityLifecycleCallbacks(callbacks)
    }
  }
}
